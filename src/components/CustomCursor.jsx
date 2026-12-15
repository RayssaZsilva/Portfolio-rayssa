import { useEffect, useRef } from "react";

export default function CustomCursor() {
  const cursor = useRef(null);

  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const move = (event) => {
      if (event.pointerType !== "mouse") return;
      cursor.current.style.left = event.clientX + "px";
      cursor.current.style.top = event.clientY + "px";
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  return <div ref={cursor} className="cursor" aria-hidden="true" style={{ left: 0, top: 0 }} />;
}
