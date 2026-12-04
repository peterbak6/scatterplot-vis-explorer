import * as d3 from 'd3';
import {useMemo} from 'react';
import {CLUSTER_COLORS, MUTED} from '../../core/encoding/palettes.ts';
import type {Table} from '../../core/data/types.ts';
import {dbscan, type DbscanResult} from './analytics/dbscan.ts';
import {basePositions, buildModel, rowFills, type ScatterModel} from './model.ts';
import type {Resolved} from './spec.ts';
import type {PlotRect} from './layers/frame.ts';

export const MARGIN = {top: 14, right: 18, bottom: 46, left: 64};

export interface ScatterState {
  model: ScatterModel | null;
  plot: PlotRect;
  bx: Float32Array;
  by: Float32Array;
  clusters: DbscanResult | null;
  hulls: ([number, number][] | null)[] | null;
  fills: string[];
  clusterColors: readonly string[];
  groups: Int32Array | null;
}

/**
 * The scatterplot's derived data, memoised by what each step depends on:
 * encoding → model; model + plot size → base pixels; base pixels + ε/minPts → clusters → fills.
 */
export function useScatter(table: Table, r: Resolved, width: number, height: number): ScatterState {
  const {e} = r;
  const modelKey = JSON.stringify([e.x, e.y, e.color, e.size, e.xScale, e.yScale, e.palette, e.pointRadius, e.maxRadius]);
  const model = useMemo(() => buildModel(table, r), [table, modelKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const plot = useMemo<PlotRect>(() => ({left: MARGIN.left, top: MARGIN.top, width: Math.max(10, width - MARGIN.left - MARGIN.right), height: Math.max(10, height - MARGIN.top - MARGIN.bottom)}), [width, height]);
  const {bx, by} = useMemo(() => (model ? basePositions(model, plot.width, plot.height) : {bx: new Float32Array(), by: new Float32Array()}), [model, plot.width, plot.height]);

  const clusters = useMemo(() => (model && e.display === 'clusters' ? dbscan(bx, by, model.rows, e.eps, e.minPts, model.rowCount) : null), [model, bx, by, e.display, e.eps, e.minPts]);
  const hulls = useMemo(() => clusters?.clusters.map(c => (c.members.length >= 3 ? d3.polygonHull(c.members.map(i => [bx[i], by[i]] as [number, number])) : null)) ?? null, [clusters, bx, by]);
  const clusterColors = CLUSTER_COLORS;
  const fills = useMemo(() => (model ? rowFills(model, e.colorSource === 'cluster' ? 'cluster' : e.colorSource === 'column' ? 'column' : 'none', clusters?.labels ?? null, clusterColors, MUTED) : []), [model, e.colorSource, clusters, clusterColors]);
  // Group per row for legend highlighting (category code or cluster id; colours may repeat, groups do not).
  const groups = useMemo(() => (e.colorSource === 'cluster' ? clusters?.labels ?? null : e.colorSource === 'column' ? model?.color?.col.codes ?? null : null), [e.colorSource, clusters, model]);
  return {model, plot, bx, by, clusters, hulls, fills, clusterColors, groups};
}
