const compact = new Intl.NumberFormat('en', {notation: 'compact', maximumFractionDigits: 1});
const plain = new Intl.NumberFormat('en', {maximumFractionDigits: 3});

/** Readable number for ticks, legends and tooltips. */
export function formatNumber(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e5) return compact.format(v);
  if (a >= 100) return plain.format(Math.round(v * 10) / 10);
  if (a === 0) return '0';
  if (a < 0.001) return v.toExponential(1);
  return plain.format(+v.toPrecision(3));
}

import type {Column} from '../data/types.ts';

/** Integer columns that look like calendar years (e.g. 2014) are shown without thousands separators. */
export function isYearLike(col: Column): boolean {
  return col.kind === 'quantitative' && col.integer && col.extent[0] >= 1800 && col.extent[1] <= 2200;
}

/** Number formatter suited to a column. */
export function formatterFor(col: Column): (v: number) => string {
  return isYearLike(col) ? (v: number) => (Number.isInteger(v) ? String(v) : formatNumber(v)) : formatNumber;
}

export const formatCount = (v: number) => new Intl.NumberFormat('en').format(v);
