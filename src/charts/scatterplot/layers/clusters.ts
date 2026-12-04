import type {Layer} from '../../../core/render/layers.ts';
import {cycle} from '../../../core/encoding/palettes.ts';
import {clipToPlot, toScreenX, toScreenY, type Frame} from './frame.ts';

/** Convex-hull outlines and labels for DBSCAN clusters, drawn over the points. */
export const clusterLayer: Layer<Frame> = {
  id: 'clusters',
  draw(ctx, f) {
    if (!f.clusters || !f.hulls) return;
    clipToPlot(ctx, f);
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.font = '600 11px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const plotted = f.rows.length;
    const minLabelled = Math.max(10, plotted * 0.01);
    f.clusters.forEach((c, i) => {
      if (c.panel !== f.panel) return;
      const color = cycle(f.clusterColors, i);
      if (f.highlight && !f.highlight.has(i)) return;
      const hull = f.hulls![i];
      if (hull) {
        ctx.beginPath();
        hull.forEach(([x, y], k) => (k ? ctx.lineTo(toScreenX(f, x), toScreenY(f, y)) : ctx.moveTo(toScreenX(f, x), toScreenY(f, y))));
        ctx.closePath();
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.9;
        ctx.stroke();
      }
      if (c.size < minLabelled) return;
      const label = `C${i + 1}`;
      const x = toScreenX(f, c.cx), y = toScreenY(f, c.cy);
      const w = ctx.measureText(label).width + 10;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - 9, w, 18, 9);
      ctx.fill();
      ctx.setLineDash([]);
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.setLineDash([4, 3]);
      ctx.fillStyle = '#373335';
      ctx.fillText(label, x, y + 0.5);
    });
  },
};
