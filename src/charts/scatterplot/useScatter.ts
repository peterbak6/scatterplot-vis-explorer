import * as d3 from 'd3';
import {useMemo} from 'react';
import {categoryView} from '../../core/encoding/categories.ts';
import {CLUSTER_COLORS, MUTED} from '../../core/encoding/palettes.ts';
import type {Table} from '../../core/data/types.ts';
import {idIndex, type IdIndex} from '../../core/data/identity.ts';
import {correlate, type Fit} from '../../core/analytics/correlation.ts';
import {dbscan} from './analytics/dbscan.ts';
import {facetLayout, facetRows, mergeClusters, type Facet, type FacetedClusters, type FacetLayout} from './analytics/facets.ts';
import {basePositions, buildModel, rowFills, type ScatterModel} from './model.ts';
import type {Resolved} from './spec.ts';

export interface ScatterState {
  model: ScatterModel | null;
  /** Panels (one when not faceted) and their layout; all panels share one plot size. */
  facets: Facet[];
  layout: FacetLayout;
  facetLabel: string | null;
  /** Base pixel positions at 1× zoom, relative to a panel's origin (same for every panel). */
  bx: Float32Array;
  by: Float32Array;
  clusters: FacetedClusters | null;
  hulls: ([number, number][] | null)[] | null;
  fills: string[];
  clusterColors: readonly string[];
  groups: Int32Array | null;
  /** Identity index (same item in several rows) and the panel each plotted row is drawn in (-1 = not plotted). */
  ids: IdIndex | null;
  rowPanel: Int32Array;
  /** Correlation + least-squares line per panel (one panel when not faceted). */
  fits: (Fit | null)[] | null;
}

/** Height of the single (unfaceted) chart for a given width. */
export const singleHeight = (w: number) => Math.round(Math.max(380, Math.min(720, w * 0.62)));

/**
 * The scatterplot's derived data, memoised by what each step depends on:
 * encoding → model → facets → layout → base pixels → clusters (per panel) → fills.
 */
export function useScatter(table: Table, r: Resolved, width: number): ScatterState {
  const {e} = r;
  const modelKey = JSON.stringify([e.x, e.y, e.color, e.size, e.xScale, e.yScale, e.palette, e.pointRadius, e.maxRadius]);
  const model = useMemo(() => buildModel(table, r), [table, modelKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const facetCol = e.facet ? table.byId.get(e.facet) : undefined;
  const facetView = facetCol ? categoryView(facetCol) : null;
  const facets = useMemo<Facet[]>(() => {
    if (!model) return [];
    if (!facetView) return [{title: '', code: 0, rows: model.rows}];
    return facetRows(model.rows, facetView.codes, facetView.categories);
  }, [model, facetView]);

  const layout = useMemo(() => facetLayout(facetView ? facets.length : 1, width, singleHeight(width)), [facets.length, facetView, width]);
  const {plotWidth: pw, plotHeight: ph} = layout;
  const {bx, by} = useMemo(() => (model ? basePositions(model, pw, ph) : {bx: new Float32Array(), by: new Float32Array()}), [model, pw, ph]);

  // DBSCAN runs inside each panel: points in different panels are never neighbours.
  const clusters = useMemo(() => {
    if (!model || e.display !== 'clusters') return null;
    return mergeClusters(facets.map(f => dbscan(bx, by, f.rows, e.eps, e.minPts, model.rowCount)), model.rowCount);
  }, [model, facets, bx, by, e.display, e.eps, e.minPts]);
  const hulls = useMemo(() => clusters?.clusters.map(c => (c.members.length >= 3 ? d3.polygonHull(c.members.map(i => [bx[i], by[i]] as [number, number])) : null)) ?? null, [clusters, bx, by]);
  const clusterColors = CLUSTER_COLORS;
  const fills = useMemo(() => (model ? rowFills(model, e.colorSource === 'cluster' ? 'cluster' : e.colorSource === 'column' ? 'column' : 'none', clusters?.labels ?? null, clusterColors, MUTED) : []), [model, e.colorSource, clusters, clusterColors]);
  // Group per row for legend highlighting (category code or cluster id; colours may repeat, groups do not).
  const groups = useMemo(() => (e.colorSource === 'cluster' ? clusters?.labels ?? null : e.colorSource === 'column' ? model?.color?.col.codes ?? null : null), [e.colorSource, clusters, model]);
  const ids = useMemo(() => idIndex(table), [table]);
  const rowPanel = useMemo(() => {
    const rp = new Int32Array(table.rowCount).fill(-1);
    facets.forEach((f, p) => { for (const r of f.rows) rp[r] = p; });
    return rp;
  }, [facets, table.rowCount]);
  // Fit in the plotted units: log10 of the values on a log axis (Spearman is unaffected by it).
  const fits = useMemo(() => {
    if (!model || e.correlation === 'off') return null;
    const t = (v: Float64Array, log: boolean) => (log ? v.map(Math.log10) : v);
    const tx = t(model.xCol.values, e.xScale === 'log'), ty = t(model.yCol.values, e.yScale === 'log');
    // One fit per panel; without facets there is a single panel holding all rows.
    return facets.map(fc => correlate(e.correlation as 'pearson' | 'spearman', tx, ty, fc.rows));
  }, [model, facets, e.correlation, e.xScale, e.yScale]);
  return {fits, ids, rowPanel, model, facets, layout, facetLabel: facetView ? facetCol!.label : null, bx, by, clusters, hulls, fills, clusterColors, groups};
}
