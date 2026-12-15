import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { RaiaAvatar } from "../raia/RaiaAvatar";

function supportsWebGL() {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!context;
}
const available = supportsWebGL();

export default function RaiaAvatar3D({ raia, dock, openChat, onVisibility, avatarRef }) {
  const home = useRef(null);
  const tap = useRef(null);
  const [host] = useState(() => Object.assign(document.createElement("div"), { className: "raia-scene" }));
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const { state } = useSyncExternalStore(raia.subscribe, raia.get);

  // Move the same WebGL canvas between the hero and chat without rebuilding the model.
  useLayoutEffect(() => {
    (dock || home.current).append(host);
    return () => host.remove();
  }, [dock, host]);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(host);
    const mobile = matchMedia("(max-width: 760px), (pointer: coarse)");
    const adapt = () => raia.quality(!(mobile.matches &&
      (navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4)));
    adapt();
    mobile.addEventListener("change", adapt);
    return () => {
      observer.disconnect();
      mobile.removeEventListener("change", adapt);
    };
  }, [host, raia]);

  // Observe the fixed home slot, never the canvas moved into the dialog.
  useEffect(() => {
    if (!ready) return;
    const observer = new IntersectionObserver(entries => {
      for (const { intersectionRatio } of entries) {
        if (intersectionRatio >= 0.32) onVisibility(true);
        else if (intersectionRatio <= 0.15) onVisibility(false);
      }
    }, { rootMargin: "-76px 0px 0px", threshold: [0, 0.15, 0.32] });
    observer.observe(home.current);
    return () => observer.disconnect();
  }, [ready, onVisibility]);

  const interactive = available && !dock;
  return (
    <div className="avatar3d" ref={home}>
      {ready && !dock && (
        <button type="button" className="raia-hello" aria-haspopup="dialog" onClick={openChat}>
          Oi! Sou a raIA. Vamos conversar?
        </button>
      )}
      {createPortal(
        <div className="raia-stage" data-state={state} ref={avatarRef}
          role={interactive ? "button" : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-haspopup={interactive ? "dialog" : undefined}
          aria-label={interactive ? "Conversar com a raIA. Arraste para girar" : undefined}
          onKeyDown={event => {
            if (interactive && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              openChat();
            }
          }}
          onPointerDownCapture={e => {
            tap.current = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null;
          }}
          onPointerMoveCapture={e => {
            const start = tap.current;
            if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5)
              tap.current = null;
          }}
          onPointerCancelCapture={() => { tap.current = null; }}
          onClick={event => {
            // Include gaps between meshes in the touch target, but never a drag.
            if (interactive && (tap.current || event.detail === 0)) openChat();
            tap.current = null;
          }}>
          {!available ? (
            <button className="raia-offline" onClick={openChat} type="button">
              {dock ? "raIA" : "Conversar com a raIA · 3D indisponível"}
            </button>
          ) : <RaiaAvatar api={raia} active={visible || !!dock} compact={!!dock}
            onReady={() => setReady(true)} />}
        </div>, host)}
    </div>
  );
}
