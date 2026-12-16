import { Vector2 } from "three";

// Screen coordinates are independent of the canvas resolution and device pixel ratio.
export function createGaze() {
  const direction = new Vector2();
  let x = 0, y = 0, present = false, dirty = false;
  function reset() {
    present = dirty = false;
    direction.set(0, 0);
  }
  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    x = event.clientX;
    y = event.clientY;
    present = dirty = true;
  }
  function invalidate() {
    dirty = present;
  }
  function exit(event: PointerEvent) {
    if (event.pointerType === "mouse" && !event.relatedTarget) reset();
  }

  return {
    direction,
    // Only the render loop reads layout, at most once per changed frame.
    sample(canvas: HTMLCanvasElement) {
      if (!present) return false;
      if (dirty) {
        const { left, top, width, height } = canvas.getBoundingClientRect();
        if (!width || !height) return false;
        // Keep small chat avatars responsive without magnifying tiny movements.
        direction.set(
          (x - left - width / 2) / Math.max(width * 0.6, 150),
          (top + height / 2 - y) / Math.max(height * 0.5, 130),
        );
        dirty = false;
      }
      return true;
    },
    connect(canvas: HTMLCanvasElement) {
      const controller = new AbortController();
      const options = { capture: true, passive: true, signal: controller.signal };
      window.addEventListener("pointermove", move, options);
      window.addEventListener("pointerout", exit, options);
      window.addEventListener("pointercancel", reset, options);
      window.addEventListener("blur", reset, { signal: controller.signal });
      document.addEventListener("visibilitychange", reset, options);
      window.addEventListener("scroll", invalidate, options);
      window.addEventListener("resize", invalidate, options);
      const observer = new ResizeObserver(invalidate);
      observer.observe(canvas);
      return () => {
        controller.abort();
        observer.disconnect();
        reset();
      };
    },
  };
}
