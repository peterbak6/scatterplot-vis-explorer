import type {HexGrid} from '../analytics/hexbin.ts';
import type {PanelCluster} from '../analytics/facets.ts';
import type {ScatterModel} from '../model.ts';

export interface PlotRect { left: number; top: number; width: number; height: number }

/** Everything a layer needs for one redraw. Geometry is precomputed; layers only transform and paint. */
export interface Frame {
  plot: PlotRect;
  /** Zoom transform: screen = plot origin + t + k × base. */
  k: number;
  tx: number;
  ty: number;
  model: ScatterModel;
  /** Panel being drawn and its rows (draw order). */
  panel: number;
  rows: Uint32Array;
  bx: Float32Array;
  by: Float32Array;
  fills: string[];
  opacity: number;
  /** Group per row (category code / cluster id) and the emphasised groups; others are muted. */
  groups: Int32Array | null;
  highlight: Set<number> | null;
  outline: boolean;
  hex: HexGrid | null;
  densityColor: ((count: number) => string) | null;
  clusters: PanelCluster[] | null;
  hulls: ([number, number][] | null)[] | null;
  clusterColors: readonly string[];
}

export const toScreenX = (f: Frame, bx: number) => f.plot.left + f.tx + f.k * bx;
export const toScreenY = (f: Frame, by: number) => f.plot.top + f.ty + f.k * by;

export function clipToPlot(ctx: CanvasRenderingContext2D, f: Frame) {
  ctx.beginPath();
  ctx.rect(f.plot.left, f.plot.top, f.plot.width, f.plot.height);
  ctx.clip();
}
