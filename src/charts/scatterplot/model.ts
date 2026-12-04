import * as d3 from 'd3';
import {categoryView} from '../../core/encoding/categories.ts';
import {categoricalColor, radiusScale, unitScale, type CategoricalColorScale} from '../../core/encoding/scales.ts';
import {categoricalPalette, cycle, NEUTRAL} from '../../core/encoding/palettes.ts';
import type {CategoricalColumn, QuantitativeColumn, Table} from '../../core/data/types.ts';
import type {Resolved} from './spec.ts';

/**
 * Everything the scatterplot draws, in data-independent unit space.
 * Built once per encoding change; zoom, pan and hover never rebuild it.
 */
export interface ScatterModel {
  rowCount: number;
  xCol: QuantitativeColumn;
  yCol: QuantitativeColumn;
  /** Data → [0, 1] (nice domain); multiply by the plot extent to get pixels. */
  xUnit: d3.ScaleContinuousNumeric<number, number>;
  yUnit: d3.ScaleContinuousNumeric<number, number>;
  /** Unit position per row; NaN when the row cannot be placed. */
  ux: Float32Array;
  uy: Float32Array;
  /** Plottable rows in draw order (large marks first so small ones stay visible). */
  rows: Uint32Array;
  /** Rows that could not be placed, by reason. */
  dropped: {missing: number; nonPositive: number};
  color: {col: CategoricalColumn; scale: CategoricalColorScale} | null;
  sizeCol: QuantitativeColumn | null;
  /** Radius in pixels per row. */
  radius: Float32Array;
  radiusOf: ((v: number) => number) | null;
}

export function buildModel(table: Table, {e}: Resolved): ScatterModel | null {
  const xCol = e.x ? table.byId.get(e.x) : undefined, yCol = e.y ? table.byId.get(e.y) : undefined;
  if (xCol?.kind !== 'quantitative' || yCol?.kind !== 'quantitative') return null;
  const n = table.rowCount;
  const xUnit = unitScale(xCol, e.xScale), yUnit = unitScale(yCol, e.yScale);
  const ux = new Float32Array(n), uy = new Float32Array(n);
  const keep: number[] = [];
  let missing = 0, nonPositive = 0;
  for (let i = 0; i < n; i++) {
    const vx = xCol.values[i], vy = yCol.values[i];
    if (Number.isNaN(vx) || Number.isNaN(vy)) { ux[i] = uy[i] = NaN; missing++; continue; }
    if ((e.xScale === 'log' && vx <= 0) || (e.yScale === 'log' && vy <= 0)) { ux[i] = uy[i] = NaN; nonPositive++; continue; }
    ux[i] = xUnit(vx); uy[i] = yUnit(vy);
    keep.push(i);
  }

  const colorSrc = e.color ? table.byId.get(e.color) : undefined;
  const colorView = colorSrc ? categoryView(colorSrc) : null;
  const color = colorView ? {col: colorView, scale: categoricalColor(colorView, categoricalPalette(e.palette).colors)} : null;

  const sizeSrc = e.size ? table.byId.get(e.size) : undefined;
  const sizeCol = sizeSrc?.kind === 'quantitative' ? sizeSrc : null;
  const radiusOf = sizeCol ? radiusScale(sizeCol, e.maxRadius, 1) : null;
  const radius = new Float32Array(n).fill(e.pointRadius);
  if (sizeCol && radiusOf) for (let i = 0; i < n; i++) { const r = radiusOf(sizeCol.values[i]); radius[i] = Number.isNaN(r) ? 1 : r; }

  // Draw order: by size (desc) when sized, else grouped by colour code so canvas fills batch well;
  // a fixed shuffle within groups avoids one category always painting over another.
  let order = keep;
  if (sizeCol) order = keep.sort((a, b) => radius[b] - radius[a]);
  else if (color) {
    const hash = (i: number) => ((i * 2654435761) >>> 0) / 4294967296;
    order = keep.sort((a, b) => hash(a) - hash(b));
  }
  return {rowCount: n, xCol, yCol, xUnit, yUnit, ux, uy, rows: Uint32Array.from(order), dropped: {missing, nonPositive}, color, sizeCol, radius, radiusOf};
}

/** Base pixel positions (1× zoom, plot origin top-left). Recomputed only on resize or model change. */
export function basePositions(m: ScatterModel, width: number, height: number): {bx: Float32Array; by: Float32Array} {
  const bx = new Float32Array(m.rowCount), by = new Float32Array(m.rowCount);
  for (let i = 0; i < m.rowCount; i++) { bx[i] = m.ux[i] * width; by[i] = (1 - m.uy[i]) * height; }
  return {bx, by};
}

/** Fill colour per row for the active colour source. */
export function rowFills(m: ScatterModel, source: 'column' | 'cluster' | 'none', clusterLabels: Int32Array | null, clusterColors: readonly string[], noiseColor: string): string[] {
  const fills: string[] = new Array(m.rowCount).fill(NEUTRAL);
  if (source === 'column' && m.color) {
    const {col, scale} = m.color;
    for (let i = 0; i < m.rowCount; i++) { const c = col.codes[i]; fills[i] = c < 0 ? NEUTRAL : scale.colorOfCode[c]; }
  } else if (source === 'cluster' && clusterLabels) {
    for (let i = 0; i < m.rowCount; i++) { const l = clusterLabels[i]; fills[i] = l >= 0 ? cycle(clusterColors, l) : noiseColor; }
  }
  return fills;
}
