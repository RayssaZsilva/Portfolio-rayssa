import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { RaiaAvatar } from "../raia/RaiaAvatar";

function supportsWebGL() {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!context;
}
const available = supportsWebGL();

export default function RaiaAvatar3D({ raia, dock, openChat }) {
  const home = useRef(null);
  const tap = useRef(null);
  const [host] = useState(() => Object.assign(document.createElement("div"), { className: "raia-scene" }));
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(false);
  const [greeted, setGreeted] = useState(false);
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

  useEffect(() => {
    if (!ready || greeted) return;
    const timer = setTimeout(() => setGreeted(true), dock ? 0 : 6000);
    return () => clearTimeout(timer);
  }, [ready, dock, greeted]);

  return (
    <div className="avatar3d" ref={home} role={available && !dock ? "button" : undefined} tabIndex={dock || !available ? -1 : 0}
      aria-label="Conversar com a raIA. Arraste para girar"
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openChat();
        }
      }}>
      {ready && !greeted && !dock && (
        <span className="raia-hello" role="status">Olá! Eu sou a raIA, como posso ajudar?</span>
      )}
      {createPortal(
        <div className="raia-stage" data-state={state}
          onPointerDownCapture={e => {
            tap.current = e.isPrimary && e.button === 0 ? [e.clientX, e.clientY] : null;
          }}
          onPointerMoveCapture={e => {
            const start = tap.current;
            if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5)
              tap.current = null;
          }}
          onPointerCancelCapture={() => { tap.current = null; }}
          onClick={() => {
            // Include gaps between meshes in the touch target, but never a drag.
            if (tap.current && !dock) openChat();
            tap.current = null;
          }}>
          {!available ? (
            <button className="raia-offline" onClick={openChat} type="button">
              {dock ? "raIA" : "Conversar com a raIA · 3D indisponível"}
            </button>
          ) : <RaiaAvatar api={raia} active={visible || !!dock} compact={!!dock}
            onReady={() => setReady(true)} onClick={openChat} />}
        </div>, host)}
    </div>
  );
}
