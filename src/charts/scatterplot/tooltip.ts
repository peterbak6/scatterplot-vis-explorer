import {cellText} from '../../core/data/infer.ts';
import {formatCount, formatNumber} from '../../core/encoding/format.ts';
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
    const label = table.labelColumn ? table.byId.get(table.labelColumn) : undefined;
    const rows: TooltipRow[] = [
      {label: m.xCol.label, value: cellText(m.xCol, i, formatNumber)},
      {label: m.yCol.label, value: cellText(m.yCol, i, formatNumber)},
    ];
    if (m.color) { const c = table.byId.get(r.e.color!)!; rows.push({label: c.label, value: cellText(c, i, formatNumber), swatch: r.e.colorSource === 'column' ? state.fills[i] : undefined}); }
    if (m.sizeCol) rows.push({label: m.sizeCol.label, value: cellText(m.sizeCol, i, formatNumber)});
    if (state.clusters) { const l = state.clusters.labels[i]; rows.push({label: 'Cluster', value: l >= 0 ? `C${l + 1} (${formatCount(state.clusters.clusters[l].size)} points)` : 'Noise', swatch: state.fills[i]}); }
    return {title: label ? cellText(label, i, formatNumber) : `Row ${formatCount(i + 1)}`, rows};
  }
  // Hexagon: count, share, and the data range it covers (inverted from its pixel extent at this zoom).
  const {bin, k} = h;
  const {width, height} = state.plot, R = state.model ? r.e.hexRadius : 0;
  const ux0 = (bin.x - R) / (k * width), ux1 = (bin.x + R) / (k * width);
  const uy0 = 1 - (bin.y + R) / (k * height), uy1 = 1 - (bin.y - R) / (k * height);
  const total = m.rows.length;
  return {
    title: `${formatCount(bin.count)} points`,
    rows: [
      {label: 'Share of plotted', value: `${((bin.count / total) * 100).toFixed(bin.count / total < 0.01 ? 2 : 1)}%`},
      {label: m.xCol.label, value: `${formatNumber(m.xUnit.invert(ux0))} – ${formatNumber(m.xUnit.invert(ux1))}`},
      {label: m.yCol.label, value: `${formatNumber(m.yUnit.invert(uy0))} – ${formatNumber(m.yUnit.invert(uy1))}`},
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
  return {title: `${m.yCol.label} vs ${m.xCol.label}`, subtitle: parts.join(' · ')};
}
