import * as d3 from 'd3';
import type {CategoricalColumn, QuantitativeColumn} from '../data/types.ts';
import {cycle} from './palettes.ts';

export type ScaleType = 'linear' | 'log';

/** Why a log scale cannot be used for a column ('' when it can). */
export function logReason(col: QuantitativeColumn): string {
  return col.extent[0] > 0 ? '' : `Log needs values above zero; ${col.label} reaches ${col.extent[0]}`;
}

/**
 * Maps a quantitative column onto [0, 1] with a nice domain.
 * Charts multiply by their pixel extent, so data → unit → pixels stays one consistent chain
 * (scatterplot axes, parallel-coordinate axes, legends).
 */
export function unitScale(col: QuantitativeColumn, type: ScaleType, pad = 0.02): d3.ScaleContinuousNumeric<number, number> {
  let [lo, hi] = col.extent;
  if (type === 'log' && lo > 0) {
    if (lo === hi) { lo /= 2; hi *= 2; }
    // Pad in log space so marks at the extremes are not cut by the frame.
    const f = 10 ** ((Math.log10(hi) - Math.log10(lo)) * pad);
    return d3.scaleLog().domain([lo / f, hi * f]).range([0, 1]).nice();
  }
  if (lo === hi) { const p = lo === 0 ? 1 : Math.abs(lo) * 0.1; lo -= p; hi += p; }
  const p = (hi - lo) * pad;
  // Never pad a non-negative column below zero (counts, sizes): 0 stays a meaningful edge.
  return d3.scaleLinear().domain([col.extent[0] >= 0 && lo - p < 0 ? Math.min(lo, 0) : lo - p, hi + p]).range([0, 1]).nice();
}

export interface CategoryEntry { label: string; color: string; count: number; code: number }

export interface CategoricalColorScale {
  /** Colour per category code (index = code). */
  colorOfCode: string[];
  entries: CategoryEntry[];
  missingCount: number;
}

/** Categorical colour in the column's category order; colours repeat when the palette runs out. */
export function categoricalColor(col: CategoricalColumn, palette: readonly string[]): CategoricalColorScale {
  const colorOfCode = col.categories.map((_, code) => cycle(palette, code));
  const entries = col.categories.map((label, code) => ({label, color: colorOfCode[code], count: col.counts[code], code}));
  return {colorOfCode, entries, missingCount: col.missing};
}

/** Why a column cannot drive area-proportional size ('' when it can). */
export function sizeReason(col: QuantitativeColumn): string {
  return col.extent[0] < 0 ? `Size needs non-negative values; ${col.label} reaches ${col.extent[0]}` : '';
}

/** Area-proportional radius: r ∝ √value, so a value twice as large covers twice the area. */
export function radiusScale(col: QuantitativeColumn, maxRadius: number, minRadius = 1): (v: number) => number {
  const s = d3.scaleSqrt().domain([0, col.extent[1] || 1]).range([0, maxRadius]);
  return v => (Number.isNaN(v) ? NaN : Math.max(minRadius, s(v)));
}

/** Three round reference values for a size legend. */
export function sizeLegendValues(max: number): number[] {
  if (!(max > 0)) return [];
  const top = d3.tickStep(0, max, 3) * Math.floor(max / d3.tickStep(0, max, 3)) || max;
  return [top / 4, top / 2, top].map(v => +v.toPrecision(2));
}
