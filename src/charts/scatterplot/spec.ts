import type {CorrelationMethod} from '../../core/analytics/correlation.ts';
import {resolveChannel, type ChannelDef} from '../../core/encoding/channels.ts';
import {categoryView} from '../../core/encoding/categories.ts';
import {logReason, sizeReason, type ScaleType} from '../../core/encoding/scales.ts';
import type {Table} from '../../core/data/types.ts';

/** How rows are displayed: individual points, a hexbin density heatmap, or DBSCAN clusters. */
export type Display = 'points' | 'heatmap' | 'clusters';
export type CountScale = 'linear' | 'sqrt' | 'log';

/** Most small-multiple panels offered (CWUR has 59 countries). */
export const MAX_FACETS = 64;

/** Channels the scatterplot exposes; the core decides which columns fit each one. */
export const CHANNELS = {
  x: {id: 'x', label: 'X', accepts: ['quantitative']},
  y: {id: 'y', label: 'Y', accepts: ['quantitative']},
  color: {id: 'color', label: 'Color', accepts: ['categorical'], allowLowCardinality: true, optional: true, noneLabel: 'None'},
  facet: {id: 'facet', label: 'Facet', accepts: ['categorical'], allowLowCardinality: true, optional: true, noneLabel: 'None',
    check: c => { const n = categoryView(c)?.categories.length ?? 0; return n > MAX_FACETS ? `Facet needs ≤ ${MAX_FACETS} groups; ${c.label} has ${n}` : ''; }},
  size: {id: 'size', label: 'Size', accepts: ['quantitative'], optional: true, noneLabel: 'Fixed', check: c => (c.kind === 'quantitative' ? sizeReason(c) : '')},
} satisfies Record<string, ChannelDef>;

export type ChannelId = keyof typeof CHANNELS;

export interface ScatterSettings {
  /** Column ids; `undefined` = not chosen yet (use dataset defaults), `null` = explicitly none. */
  x?: string | null;
  y?: string | null;
  color?: string | null;
  size?: string | null;
  /** Small multiples: one panel per category, shared axes. */
  facet?: string | null;
  xScale: ScaleType;
  yScale: ScaleType;
  display: Display;
  pointRadius: number;
  maxRadius: number;
  opacity: number;
  hexRadius: number;
  countScale: CountScale;
  /** DBSCAN neighbourhood radius in pixels at 1× zoom. */
  eps: number;
  minPts: number;
  palette: string;
  densityPalette: string;
  /** Correlation coefficient and least-squares line (Points only): one per panel, or one overall without facets. */
  correlation: 'off' | CorrelationMethod;
}

export const DEFAULT_SETTINGS: ScatterSettings = {
  xScale: 'linear', yScale: 'linear', display: 'points', pointRadius: 3, maxRadius: 14, opacity: 0.7,
  hexRadius: 12, countScale: 'sqrt', eps: 12, minPts: 12, palette: 'dark2', densityPalette: 'oranges', correlation: 'off',
};

/** How marks get their colour after all rules are applied. */
export type ColorSource = 'column' | 'cluster' | 'density' | 'none';

export interface Resolved {
  e: ScatterSettings & {x: string | null; y: string | null; color: string | null; size: string | null; facet: string | null; colorSource: ColorSource};
  /** `key:value` → reason the choice is unavailable (key with empty value = the whole control). */
  why: Map<string, string>;
}

/** First categorical column with a useful number of groups; low-cardinality numbers only as a last resort. */
function autoColor(table: Table, avoid: (string | null)[]): string | null {
  const fits = (c: Table['columns'][number]) => {
    if (c.id === table.idColumn || avoid.includes(c.id)) return false;
    const v = categoryView(c);
    return !!v && v.categories.length >= 2 && v.categories.length <= 12;
  };
  return (table.columns.find(c => c.kind === 'categorical' && fits(c)) ?? table.columns.find(fits))?.id ?? null;
}

/**
 * Applies every availability rule once. Disabled choices are reported with a reason and the
 * effective value falls back, while the user's own choice is kept for when the rule stops applying.
 */
export function resolve(table: Table, s: ScatterSettings, hints: Partial<Record<ChannelId, string | null>> = {}): Resolved {
  const why = new Map<string, string>();
  const x = resolveChannel(table, CHANNELS.x, s.x, [hints.x]);
  const y = resolveChannel(table, CHANNELS.y, s.y, [hints.y], x ? [x] : []);
  // A choice from another dataset that does not exist here falls back to this dataset's suggestion.
  const colorHint = hints.color === undefined ? autoColor(table, [x, y]) : hints.color;
  const color = resolveChannel(table, CHANNELS.color, s.color, [colorHint]);
  const size = resolveChannel(table, CHANNELS.size, s.size, [hints.size ?? null]);
  const facet = resolveChannel(table, CHANNELS.facet, s.facet, [hints.facet ?? null]);

  const xCol = x ? table.byId.get(x) : undefined, yCol = y ? table.byId.get(y) : undefined;
  let xScale = s.xScale, yScale = s.yScale;
  if (xCol?.kind === 'quantitative') { const r = logReason(xCol); if (r) { why.set('xScale:log', r); xScale = 'linear'; } }
  if (yCol?.kind === 'quantitative') { const r = logReason(yCol); if (r) { why.set('yScale:log', r); yScale = 'linear'; } }

  let colorSource: ColorSource = color ? 'column' : 'none';
  if (s.display === 'heatmap') {
    why.set('color:', 'The heatmap is coloured by point count. Display as Points to colour by a column.');
    why.set('size:', 'Hexagons have a fixed size. Display as Points or Clusters to size by a column.');
    colorSource = 'density';
  } else if (s.display === 'clusters') {
    why.set('color:', 'Points are coloured by cluster. Display as Points to colour by a column.');
    colorSource = 'cluster';
  }
  // Correlation is offered for Points only (the section is hidden otherwise).
  const correlation = s.display === 'points' ? s.correlation : 'off';
  if (colorSource !== 'column') why.set('palette:', why.get('color:') || 'Choose a Color column to use a palette.');

  return {e: {...s, x, y, color, size, facet, xScale, yScale, colorSource, correlation}, why};
}
