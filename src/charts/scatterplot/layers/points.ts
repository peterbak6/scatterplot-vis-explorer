import type {Layer} from '../../../core/render/layers.ts';
import {MUTED} from '../../../core/encoding/palettes.ts';
import {clipToPlot, type Frame} from './frame.ts';

const TAU = Math.PI * 2;

/**
 * Circles batched by consecutive fill colour (one canvas path per run), culled to the plot.
 * With a highlight, muted marks are painted first so emphasised ones stay on top.
 */
export const pointsLayer: Layer<Frame> = {
  id: 'points',
  draw(ctx, f) {
    clipToPlot(ctx, f);
    const {radius} = f.model;
    const rows = f.rows;
    const ox = f.plot.left + f.tx, oy = f.plot.top + f.ty;
    const x0 = f.plot.left, x1 = x0 + f.plot.width, y0 = f.plot.top, y1 = y0 + f.plot.height;
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';

    const pass = (wanted: (row: number) => boolean, alpha: number, override?: string) => {
      ctx.globalAlpha = alpha;
      let current = '';
      let open = false;
      const flush = () => { if (open) { ctx.fill(); if (f.outline) ctx.stroke(); open = false; } };
      for (let n = 0; n < rows.length; n++) {
        const i = rows[n];
        if (!wanted(i)) continue;
        const fill = f.fills[i];
        const r = radius[i], x = ox + f.k * f.bx[i], y = oy + f.k * f.by[i];
        if (x + r < x0 || x - r > x1 || y + r < y0 || y - r > y1) continue;
        const c = override ?? fill;
        if (c !== current) { flush(); ctx.fillStyle = c; current = c; }
        if (!open) { ctx.beginPath(); open = true; }
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      flush();
    };

    if (f.highlight && f.groups) {
      const hl = f.highlight, g = f.groups;
      pass(i => !hl.has(g[i]), 0.35, MUTED);
      pass(i => hl.has(g[i]), Math.max(f.opacity, 0.85));
    } else {
      pass(() => true, f.opacity);
    }
  },
};
