/**
 * Correlation and least-squares fit. Pure and chart-agnostic (parallel coordinates reuses it).
 * Inputs are value arrays plus the row indices to use; rows with a non-finite value are skipped.
 */

export type CorrelationMethod = 'pearson' | 'spearman';

export interface Fit {
  method: CorrelationMethod;
  /** Pearson r or Spearman ρ. */
  r: number;
  n: number;
  /** Least-squares line y = slope·x + intercept, in the (transformed) units given. */
  slope: number;
  intercept: number;
}

function pairs(xs: ArrayLike<number>, ys: ArrayLike<number>, rows: ArrayLike<number>): [Float64Array, Float64Array] {
  const x: number[] = [], y: number[] = [];
  for (let k = 0; k < rows.length; k++) {
    const i = rows[k], a = xs[i], b = ys[i];
    if (Number.isFinite(a) && Number.isFinite(b)) { x.push(a); y.push(b); }
  }
  return [Float64Array.from(x), Float64Array.from(y)];
}

/** Pearson r and the least-squares line; null when n < 3 or either variable is constant. */
function pearsonCore(x: Float64Array, y: Float64Array): {r: number; slope: number; intercept: number} | null {
  const n = x.length;
  if (n < 3) return null;
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += x[i]; my += y[i]; }
  mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) { const dx = x[i] - mx, dy = y[i] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  if (sxx === 0 || syy === 0) return null;
  const slope = sxy / sxx;
  return {r: sxy / Math.sqrt(sxx * syy), slope, intercept: my - slope * mx};
}

/** Ranks 1..n; tied values share their average rank. */
export function ranks(v: Float64Array): Float64Array {
  const order = Array.from(v.keys()).sort((a, b) => v[a] - v[b]);
  const out = new Float64Array(v.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j + 1 < order.length && v[order[j + 1]] === v[order[i]]) j++;
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[order[k]] = rank;
    i = j + 1;
  }
  return out;
}

/**
 * Correlation with the least-squares line through the data.
 * Spearman ρ is Pearson r of the ranks; the drawn line is still the least-squares fit of the values.
 */
export function correlate(method: CorrelationMethod, xs: ArrayLike<number>, ys: ArrayLike<number>, rows: ArrayLike<number>): Fit | null {
  const [x, y] = pairs(xs, ys, rows);
  const line = pearsonCore(x, y);
  if (!line) return null;
  const r = method === 'pearson' ? line.r : pearsonCore(ranks(x), ranks(y))?.r;
  if (r == null || !Number.isFinite(r)) return null;
  return {method, r, n: x.length, slope: line.slope, intercept: line.intercept};
}

/** When to use which — shown as help on the choice buttons. */
export const METHOD_HELP: Record<CorrelationMethod, string> = {
  pearson: 'Pearson r: strength of a straight-line relationship between two numeric measurements. Use it when the cloud looks roughly linear and has no strong outliers; outliers and curves distort it.',
  spearman: 'Spearman ρ: correlation of the ranks, so it captures any relationship that steadily rises or falls, straight or curved. Use it for ranks and ordinal scales (e.g. university rank columns), skewed data, or when outliers are present.',
};
