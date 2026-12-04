import type {Cluster, DbscanResult} from './dbscan.ts';

/** One small-multiple panel: a category of the facet column and its rows (in draw order). */
export interface Facet { title: string; code: number; rows: Uint32Array }

/**
 * Splits plotted rows by a category code, keeping draw order. Rows with a missing facet value
 * get their own "Missing" panel instead of disappearing.
 */
export function facetRows(rows: Uint32Array, codes: Int32Array, categories: string[]): Facet[] {
  const buckets: number[][] = categories.map(() => []);
  const missing: number[] = [];
  for (const r of rows) { const c = codes[r]; (c < 0 ? missing : buckets[c]).push(r); }
  const facets: Facet[] = categories.map((title, code) => ({title, code, rows: Uint32Array.from(buckets[code])})).filter(f => f.rows.length > 0);
  if (missing.length) facets.push({title: 'Missing', code: -1, rows: Uint32Array.from(missing)});
  return facets;
}

export interface PanelRect { left: number; top: number; width: number; height: number }
export interface FacetLayout { cols: number; rows: number; plotWidth: number; plotHeight: number; panels: PanelRect[]; height: number; titled: boolean }

export const GRID = {left: 64, right: 18, top: 14, bottom: 46};
const PANEL = {title: 22, axis: 20, gap: 16, minWidth: 220, aspect: 0.78};

/**
 * Lays out n equally sized panels. Equal sizes keep one shared pixel scale, so base positions,
 * zoom and DBSCAN distances mean the same in every panel. n = 1 is the plain single chart.
 */
export function facetLayout(n: number, width: number, singleHeight: number): FacetLayout {
  const inner = Math.max(40, width - GRID.left - GRID.right);
  if (n <= 1) {
    const h = Math.max(10, singleHeight - GRID.top - GRID.bottom);
    return {cols: 1, rows: 1, plotWidth: inner, plotHeight: h, panels: [{left: GRID.left, top: GRID.top, width: inner, height: h}], height: singleHeight, titled: false};
  }
  const cols = Math.max(1, Math.min(n, Math.floor((inner + PANEL.gap) / (PANEL.minWidth + PANEL.gap))));
  const rows = Math.ceil(n / cols);
  const plotWidth = Math.floor((inner - (cols - 1) * PANEL.gap) / cols);
  const plotHeight = Math.round(Math.min(plotWidth * PANEL.aspect, 420));
  const cellHeight = PANEL.title + plotHeight + PANEL.axis;
  const panels = Array.from({length: n}, (_, i) => ({
    left: GRID.left + (i % cols) * (plotWidth + PANEL.gap),
    top: GRID.top + Math.floor(i / cols) * (cellHeight + PANEL.gap) + PANEL.title,
    width: plotWidth, height: plotHeight,
  }));
  return {cols, rows, plotWidth, plotHeight, panels, height: GRID.top + rows * cellHeight + (rows - 1) * PANEL.gap + GRID.bottom - PANEL.axis, titled: true};
}

export interface PanelCluster extends Cluster { panel: number }
export interface FacetedClusters extends Omit<DbscanResult, 'clusters'> { clusters: PanelCluster[] }

/** Merges per-panel DBSCAN results into one numbering (largest first) across all panels. */
export function mergeClusters(results: DbscanResult[], rowCount: number): FacetedClusters {
  const labels = new Int32Array(rowCount).fill(-2);
  const all: {c: Cluster; panel: number}[] = [];
  let noiseCount = 0;
  results.forEach((res, panel) => {
    noiseCount += res.noiseCount;
    res.clusters.forEach(c => all.push({c, panel}));
    for (let i = 0; i < rowCount; i++) if (res.labels[i] === -1) labels[i] = -1;
  });
  all.sort((a, b) => b.c.size - a.c.size);
  const clusters = all.map(({c, panel}, id) => {
    for (const m of c.members) labels[m] = id;
    return {...c, id, panel};
  });
  return {labels, clusters, noiseCount};
}
