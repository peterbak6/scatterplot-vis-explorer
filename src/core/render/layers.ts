/**
 * A chart is a stack of layers drawn into one canvas, in order.
 * Each layer owns one visual concern (points, bins, hulls, polylines...) and draws ready-made geometry:
 * all data work happens before, in pure model/analytics functions.
 */
export interface Layer<F> {
  id: string;
  draw(ctx: CanvasRenderingContext2D, frame: F): void;
}

export function drawLayers<F>(ctx: CanvasRenderingContext2D, layers: Layer<F>[], frame: F) {
  for (const layer of layers) {
    ctx.save();
    layer.draw(ctx, frame);
    ctx.restore();
  }
}
