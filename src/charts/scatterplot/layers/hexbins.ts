import type {Layer} from '../../../core/render/layers.ts';
import {hexCorners} from '../analytics/hexbin.ts';
import {clipToPlot, type Frame} from './frame.ts';

/** Density hexagons; bin centres live in the zoomed content frame, so only translation is added here. */
export const hexbinLayer: Layer<Frame> = {
  id: 'hexbins',
  draw(ctx, f) {
    if (!f.hex || !f.densityColor) return;
    clipToPlot(ctx, f);
    const ox = f.plot.left + f.tx, oy = f.plot.top + f.ty;
    const r = f.hex.radius;
    const corners = hexCorners(Math.max(0.5, r - 0.6));
    const x0 = f.plot.left - r, x1 = f.plot.left + f.plot.width + r, y0 = f.plot.top - r, y1 = f.plot.top + f.plot.height + r;
    for (const b of f.hex.bins) {
      const cx = ox + b.x, cy = oy + b.y;
      if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue;
      ctx.beginPath();
      ctx.moveTo(cx + corners[0][0], cy + corners[0][1]);
      for (let k = 1; k < 6; k++) ctx.lineTo(cx + corners[k][0], cy + corners[k][1]);
      ctx.closePath();
      ctx.fillStyle = f.densityColor(b.count);
      ctx.fill();
    }
  },
};
