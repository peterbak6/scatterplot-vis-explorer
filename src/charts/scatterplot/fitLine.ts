import type {Fit} from '../../core/analytics/correlation.ts';
import {formatNumber} from '../../core/encoding/format.ts';

/** Formula, coefficient and its square, e.g. "y = 0.71x + 12.3 · r = 0.84 · r² = 0.71". */
export function fitLabel(fit: Fit, xLog: boolean, yLog: boolean): string {
  const xs = xLog ? 'log x' : 'x', ys = yLog ? 'log y' : 'y';
  const b = fit.intercept;
  const formula = `${ys} = ${formatNumber(fit.slope)}${xLog ? '·' : ''}${xs} ${b < 0 ? '−' : '+'} ${formatNumber(Math.abs(b))}`;
  const sym = fit.method === 'pearson' ? 'r' : 'ρ';
  return `${formula} · ${sym} = ${fit.r.toFixed(2)} · ${sym}² = ${(fit.r * fit.r).toFixed(2)}`;
}

export type Segment = [number, number, number, number];

/** Clips segment (x1,y1)-(x2,y2) to the rectangle [0,w]×[0,h] (Liang–Barsky); null when outside. */
export function clipSegment([x1, y1, x2, y2]: Segment, w: number, h: number): Segment | null {
  const dx = x2 - x1, dy = y2 - y1;
  let t0 = 0, t1 = 1;
  const edges: [number, number][] = [[-dx, x1], [dx, w - x1], [-dy, y1], [dy, h - y1]];
  for (const [p, q] of edges) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
    else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [x1 + t0 * dx, y1 + t0 * dy, x1 + t1 * dx, y1 + t1 * dy];
}
