import { Bloom, EffectComposer } from "@react-three/postprocessing";
import {
  Component,
  useMemo,
  useRef,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import * as T from "three";
import { model } from "./avatar/model";
import { animate } from "./animations";
import { createGaze } from "./controllers/gaze";
import type { Raia } from "./controllers";
type Props = { api: Raia; onClick?: () => void; onReady?: () => void; active?: boolean; compact?: boolean };
function Scene({
  api,
  onClick,
  inside,
  active,
}: Props & { inside: { current: boolean } }) {
  const { quality } = useSyncExternalStore(api.subscribe, api.get);
  const root = useMemo(model, []),
    update = useMemo(() => animate(root, api), [root, api]),
    reduce = useReducedMotion();
  const canvas = useThree(state => state.gl.domElement);
  const gaze = useMemo(createGaze, []);
  useEffect(() => {
    if (!active || reduce) return;
    const fine = window.matchMedia("(any-pointer: fine)");
    let disconnect: (() => void) | undefined;
    const sync = () => {
      disconnect?.();
      disconnect = fine.matches ? gaze.connect(canvas) : undefined;
    };
    sync();
    fine.addEventListener("change", sync);
    return () => {
      fine.removeEventListener("change", sync);
      disconnect?.();
    };
  }, [active, reduce, canvas, gaze]);
  const key = useRef<T.DirectionalLight>(null),
    rim = useRef<T.DirectionalLight>(null);
  const drag = useRef({
    down: false,
    start: 0,
    x: 0,
    y: 0,
    angle: 0,
    wait: 0,
    rev: -1,
    hover: false,
    moved: false,
  });
  useEffect(
    () => () => {
      root.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
          o.material.dispose();
        }
      });
    },
    [root],
  );
  useFrame(({ camera }, dt) => {
    if (camera instanceof T.PerspectiveCamera)
      camera.position.z = Math.max(17, 13.4 / camera.aspect);
    const d = drag.current,
      state = api.get();
    if (d.rev !== state.revision) {
      d.rev = state.revision;
      d.angle = state.view;
      d.wait = 0;
    }
    if (!d.down && d.wait > 0 && (d.wait -= dt) <= 0) d.angle = state.view;
    root.rotation.y +=
      Math.atan2(
        Math.sin(d.angle - root.rotation.y),
        Math.cos(d.angle - root.rotation.y),
      ) *
      (1 - Math.exp(-dt * (d.down || reduce ? 25 : 4)));
    const following = !d.down && gaze.sample(canvas);
    const l = update(
      Math.min(0.25, dt),
      camera,
      gaze.direction,
      inside.current && d.hover,
      !!reduce,
      following,
    );
    key.current!.intensity = 1.32 * l;
    rim.current!.intensity = 2.74 * l;
  });
  const d = drag.current;
  return (
    <>
      <hemisphereLight args={["#fff5ff", "#deabff", 1.78]} />
      <directionalLight ref={key} position={[-4, 6, 5]} />
      <directionalLight ref={rim} position={[4, 3, -4]} color="#e3a4ff" />
      <pointLight position={[-3, -1, 1]} color="#83deff" intensity={6} />
      <primitive
        object={root}
        onPointerOver={() => (d.hover = true)}
        onPointerOut={() => (d.hover = false)}
        onPointerDown={(e: PointerEvent) => {
          e.stopPropagation();
          Object.assign(d, {
            down: true,
            x: e.clientX,
            y: e.clientY,
            moved: false,
            start: d.angle,
          });
          (e.target as Element).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e: PointerEvent) => {
          if (d.down) {
            const dx = e.clientX - d.x;
            if (Math.hypot(dx, e.clientY - d.y) > 5) d.moved = true;
            if (d.moved) d.angle = d.start + dx * 0.012;
          }
        }}
        onPointerUp={(e: PointerEvent) => {
          if (!d.down) return;
          d.down = false;
          d.wait = 2;
          (e.target as Element).releasePointerCapture(e.pointerId);
          if (!d.moved) {
            api.react();
            onClick?.();
          }
        }}
        onPointerCancel={() => {
          d.down = false;
          d.wait = 1;
        }}
      />
      {quality && (
        <EffectComposer multisampling={2}>
          <Bloom
            intensity={0.37}
            luminanceThreshold={1.04}
            mipmapBlur
            radius={0.57}
          />
        </EffectComposer>
      )}
      {!reduce && (
        <Sparkles
          count={63}
          scale={[10, 9, 4]}
          size={2.6}
          speed={0.29}
          color="#cb9aff"
        />
      )}
    </>
  );
}
const fallback = (
  <p role="alert">
    Não foi possível iniciar o 3D. Ative o WebGL 2 e recarregue a página.
  </p>
);
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? fallback : this.props.children;
  }
}
// Keep at most one frame in flight on slow GPUs. The greeting starts
// after the GPU has finished drawing the first frame.
function FramePacer({ active, onReady }: Pick<Props, "active" | "onReady">) {
  const { gl, invalidate } = useThree();
  const ready = useRef(false);
  const pending = useRef(false);
  const mounted = useRef(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    mounted.current = !!active;
    if (active) invalidate();
    return () => { mounted.current = false; };
  }, [active, invalidate]);
  useFrame(() => {
    if (!active || pending.current) return;
    pending.current = true;
    queueMicrotask(() => {
      const ctx = gl.getContext() as WebGL2RenderingContext;
      const fence = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      ctx.flush();
      function next() {
        if (mounted.current && fence && !ctx.isContextLost() &&
            ctx.clientWaitSync(fence, 0, 0) === ctx.TIMEOUT_EXPIRED) {
          requestAnimationFrame(next);
          return;
        }
        ctx.deleteSync(fence);
        pending.current = false;
        if (!mounted.current || ctx.isContextLost()) return;
        if (!ready.current) {
          ready.current = true;
          onReady?.();
        }
        if (reduced) setTimeout(() => invalidate(), 100);
        else invalidate();
      }
      requestAnimationFrame(next);
    });
  });
  return null;
}

export function RaiaAvatar(props: Props) {
  const inside = useRef(false);
  const state = useSyncExternalStore(props.api.subscribe, props.api.get);
  return (
    <Boundary>
      <Canvas
        frameloop={props.active === false ? "never" : "demand"}
        onPointerMove={() => {
          inside.current = true;
          props.api.activity();
        }}
        onPointerLeave={() => {
          inside.current = false;
        }}
        onPointerCancel={() => {
          inside.current = false;
        }}
        fallback={fallback}
        dpr={state.quality ? [1, 1.5] : 1}
        camera={{ position: [0, 0, 17], fov: 26 }}
        gl={{ antialias: true, toneMapping: T.NoToneMapping }}
        style={{ touchAction: props.compact ? "none" : "pan-y", cursor: props.compact ? "grab" : "pointer" }}
      >
        <FramePacer active={props.active ?? true} onReady={props.onReady} />
        <Scene {...props} inside={inside} />
      </Canvas>
    </Boundary>
  );
}
