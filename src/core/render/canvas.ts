/** Sizes a canvas for the device pixel ratio and returns a context drawing in CSS pixels. */
export function fitCanvas(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** Coalesces redraw requests into one per animation frame. */
export function frameScheduler(draw: () => void): {request: () => void; cancel: () => void} {
  let id = 0;
  return {
    request: () => { if (!id) id = requestAnimationFrame(() => { id = 0; draw(); }); },
    cancel: () => { if (id) cancelAnimationFrame(id); id = 0; },
  };
}
