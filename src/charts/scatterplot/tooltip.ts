import {cellText} from '../../core/data/infer.ts';
import {formatCount, formatNumber, formatterFor} from '../../core/encoding/format.ts';
import {categoryView} from '../../core/encoding/categories.ts';
import type {Table} from '../../core/data/types.ts';
import type {TooltipRow} from '../../core/ui/Tooltip.tsx';
import type {Hover} from './ScatterplotView.tsx';
import type {Resolved} from './spec.ts';
import type {ScatterState} from './useScatter.ts';

/** Tooltip text for the hovered point or hexagon, with units and the encodings that produced it. */
export function tooltipContent(h: NonNullable<Hover>, table: Table, state: ScatterState, r: Resolved): {title: string; rows: TooltipRow[]; footer?: string} {
  const m = state.model!;
  if (h.kind === 'point') {
    const i = h.row;
    const label = table.idColumn ? table.byId.get(table.idColumn) : undefined;
    const rows: TooltipRow[] = [
      {label: m.xCol.label, value: cellText(m.xCol, i, formatterFor(m.xCol))},
      {label: m.yCol.label, value: cellText(m.yCol, i, formatterFor(m.yCol))},
    ];
    // Category-valued channels show the category label (a year stays "2014").
    if (m.color) rows.push({label: m.color.col.label, value: cellText(categoryView(table.byId.get(r.e.color!)!) ?? m.color.col, i, formatNumber), swatch: r.e.colorSource === 'column' ? state.fills[i] : undefined});
    if (m.sizeCol) rows.push({label: m.sizeCol.label, value: cellText(m.sizeCol, i, formatterFor(m.sizeCol))});
    if (state.facetLabel && r.e.facet !== r.e.color) rows.push({label: state.facetLabel, value: state.facets[h.panel]?.title ?? '—'});
    if (state.clusters) { const l = state.clusters.labels[i]; rows.push({label: 'Cluster', value: l >= 0 ? `C${l + 1} (${formatCount(state.clusters.clusters[l].size)} points)` : 'Noise', swatch: state.fills[i]}); }
    let footer: string | undefined;
    if (h.linked.length) {
      const where = state.facetLabel ? h.linked.map(r => state.facets[state.rowPanel[r]]?.title).filter(Boolean).join(', ') : '';
      footer = state.facetLabel ? `Also in ${where} (ringed)` : `${h.linked.length} more row${h.linked.length > 1 ? 's' : ''} of this ${state.ids?.label.toLowerCase() ?? 'item'} (ringed)`;
    }
    return {title: label ? cellText(label, i, formatNumber) : `Row ${formatCount(i + 1)}`, rows, footer};
  }
  // Hexagon: count, share, and the data range it covers (inverted from its pixel extent at this zoom).
  const {bin, k} = h;
  const {plotWidth: width, plotHeight: height} = state.layout, R = r.e.hexRadius;
  const ux0 = (bin.x - R) / (k * width), ux1 = (bin.x + R) / (k * width);
  const uy0 = 1 - (bin.y + R) / (k * height), uy1 = 1 - (bin.y - R) / (k * height);
  const facet = state.facetLabel ? state.facets[h.panel] : null;
  const total = facet ? facet.rows.length : m.rows.length;
  return {
    title: `${formatCount(bin.count)} points${facet ? ` · ${facet.title}` : ''}`,
    rows: [
      {label: facet ? `Share of ${facet.title}` : 'Share of plotted', value: `${((bin.count / total) * 100).toFixed(bin.count / total < 0.01 ? 2 : 1)}%`},
      {label: m.xCol.label, value: `${formatterFor(m.xCol)(m.xUnit.invert(ux0))} – ${formatterFor(m.xCol)(m.xUnit.invert(ux1))}`},
      {label: m.yCol.label, value: `${formatterFor(m.yCol)(m.yUnit.invert(uy0))} – ${formatterFor(m.yCol)(m.yUnit.invert(uy1))}`},
    ],
    footer: 'Ranges are the hexagon’s bounding box at the current zoom.',
  };
}

/** Chart title and subtitle generated from the effective settings. */
export function describe(state: ScatterState, r: Resolved, table: Table): {title: string; subtitle: string} {
  const m = state.model;
  if (!m) return {title: 'Choose two numeric columns', subtitle: ''};
  const {e} = r;
  const parts: string[] = [`${formatCount(m.rows.length)} of ${formatCount(table.rowCount)} rows`];
  if (m.dropped.missing) parts.push(`${formatCount(m.dropped.missing)} missing x or y`);
  if (m.dropped.nonPositive) parts.push(`${formatCount(m.dropped.nonPositive)} ≤ 0 on a log axis`);
  if (e.display === 'heatmap') parts.push(`hexagons ${e.hexRadius}px · count ${e.countScale === 'sqrt' ? '√' : e.countScale}`);
  else {
    if (e.colorSource === 'column' && m.color) parts.push(`colour: ${m.color.col.label}`);
    if (e.colorSource === 'cluster' && state.clusters) parts.push(`DBSCAN ε ${e.eps}px, min ${e.minPts}: ${state.clusters.clusters.length} clusters, ${formatCount(state.clusters.noiseCount)} noise`);
    if (m.sizeCol) parts.push(`size: ${m.sizeCol.label} (area)`);
  }
  if (e.correlation !== 'off') parts.push(`${e.correlation === 'pearson' ? 'Pearson r' : 'Spearman ρ'} with least-squares line${state.facetLabel ? ' per panel' : ''}`);
  if (state.facetLabel) parts.push(`one panel per ${state.facetLabel} (${state.facets.length}), shared axes`);
  return {title: `${m.yCol.label} vs ${m.xCol.label}${state.facetLabel ? ` by ${state.facetLabel}` : ''}`, subtitle: parts.join(' · ')};
}
