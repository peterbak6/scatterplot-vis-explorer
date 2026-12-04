import {formatCount, formatNumber} from '../../core/encoding/format.ts';
import {sizeLegendValues} from '../../core/encoding/scales.ts';
import {cycle, MUTED} from '../../core/encoding/palettes.ts';
import type {Selection} from '../../core/encoding/selection.ts';
import {CategoryLegend, RampLegend, SizeLegend} from '../../core/ui/Legend.tsx';
import type {Resolved} from './spec.ts';
import type {ScatterState} from './useScatter.ts';
import {densityColorFor} from './ScatterplotView.tsx';

/** Legend entries for the active colour source; `code` is the group a click highlights. */
export function legendEntries(state: ScatterState, r: Resolved) {
  const {e} = r;
  if (e.colorSource === 'column' && state.model?.color) return state.model.color.scale.entries;
  if (e.colorSource === 'cluster' && state.clusters) {
    const panelName = (p: number) => (state.facetLabel ? ` · ${state.facets[p]?.title}` : '');
    const entries = state.clusters.clusters.map((c, i) => ({label: `C${i + 1}${panelName(c.panel)}`, color: cycle(state.clusterColors, i), count: c.size, code: i}));
    if (state.clusters.noiseCount) entries.push({label: 'Noise', color: MUTED, count: state.clusters.noiseCount, code: -1});
    return entries;
  }
  return [];
}

export function ScatterLegends({state, r, selected, onSelect, maxCount}: {state: ScatterState; r: Resolved; selected: Selection; onSelect: (s: Selection) => void; maxCount: number}) {
  const {e} = r;
  const m = state.model;
  if (!m) return null;
  const entries = legendEntries(state, r);
  return (
    <div className="legends">
      {e.colorSource === 'column' && m.color && <CategoryLegend title={m.color.col.label} entries={entries} missing={m.color.scale.missingCount} selected={selected} onChange={onSelect} />}
      {e.colorSource === 'cluster' && state.clusters && (
        state.clusters.clusters.length
          ? <CategoryLegend title="DBSCAN clusters" note={`${state.clusters.clusters.length} clusters · ${formatCount(state.clusters.noiseCount)} noise · colours repeat`} entries={entries} selected={selected} onChange={onSelect} />
          : <div className="legend"><div className="legend-title">DBSCAN</div><span className="reason">No clusters at this ε and minimum: increase ε or lower the minimum.</span></div>
      )}
      {e.colorSource === 'density' && maxCount > 0 && (
        <RampLegend title={`Points per hexagon (${e.countScale === 'sqrt' ? '√' : e.countScale})`} domain={[e.countScale === 'log' ? 1 : 0, maxCount]} scale={e.countScale}
          color={densityColorFor(e.densityPalette, e.countScale, maxCount)} format={v => formatCount(Math.round(v))} />
      )}
      {e.display !== 'heatmap' && m.sizeCol && m.radiusOf && (
        <SizeLegend title={`${m.sizeCol.label}${m.sizeCol.unit ? ` (${m.sizeCol.unit})` : ''} · area`} items={sizeLegendValues(m.sizeCol.extent[1]).map(v => ({label: formatNumber(v), r: m.radiusOf!(v)}))} />
      )}
    </div>
  );
}
