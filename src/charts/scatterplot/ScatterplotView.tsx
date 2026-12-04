import * as d3 from 'd3';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {fitCanvas, frameScheduler} from '../../core/render/canvas.ts';
import {drawLayers} from '../../core/render/layers.ts';
import {formatNumber} from '../../core/encoding/format.ts';
import {sequentialPalette} from '../../core/encoding/palettes.ts';
import {hexbin, hexCorners, type HexBin, type HexGrid} from './analytics/hexbin.ts';
import {clusterLayer} from './layers/clusters.ts';
import type {Frame} from './layers/frame.ts';
import {hexbinLayer} from './layers/hexbins.ts';
import {pointsLayer} from './layers/points.ts';
import type {ScatterModel} from './model.ts';
import type {Resolved} from './spec.ts';
import type {ScatterState} from './useScatter.ts';

export type Hover = {kind: 'point'; row: number; x: number; y: number} | {kind: 'bin'; bin: HexBin; x: number; y: number; k: number} | null;

/** Screen-space d3 scale covering only the visible part of the plot under the current zoom. */
function zoomedScale(unit: d3.ScaleContinuousNumeric<number, number>, start: number, length: number, k: number, t: number, flip: boolean) {
  const a = start + t, b = start + t + k * length;
  const full = unit.copy().range(flip ? [b, a] : [a, b]);
  const [lo, hi] = flip ? [start + length, start] : [start, start + length];
  return unit.copy().domain([full.invert(lo), full.invert(hi)]).range([lo, hi]);
}

/** Log ticks are labelled at 1-2-5 only, so dense log grids stay readable. */
function tickFormatter(isLog: boolean) {
  return (v: d3.NumberValue) => {
    const n = +v;
    if (!isLog) return formatNumber(n);
    const m = n / 10 ** Math.floor(Math.log10(n) + 1e-9);
    return [1, 2, 5].some(d => Math.abs(m - d) < 1e-6) ? formatNumber(n) : '';
  };
}

export function densityColorFor(paletteId: string, countScale: 'linear' | 'sqrt' | 'log', max: number): (c: number) => string {
  const interp = sequentialPalette(paletteId).interpolate;
  const s = countScale === 'log' ? d3.scaleSequentialLog(interp).domain([1, Math.max(2, max)])
    : countScale === 'sqrt' ? d3.scaleSequentialSqrt(interp).domain([0, Math.max(1, max)])
    : d3.scaleSequential(interp).domain([0, Math.max(1, max)]);
  return c => s(c);
}

interface Props {
  width: number;
  height: number;
  state: ScatterState;
  resolved: Resolved;
  highlight: Set<number> | null;
  /** Changing it resets zoom (new axes or scales). */
  resetKey: string;
  onHover: (h: Hover) => void;
  hover: Hover;
  onDensity: (maxCount: number) => void;
}

export function ScatterplotView({width, height, state, resolved, highlight, resetKey, onHover, hover, onDensity}: Props) {
  const {e} = resolved;
  const {model, plot, bx, by, clusters, hulls, fills, clusterColors, groups} = state;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gxRef = useRef<SVGGElement>(null), gyRef = useRef<SVGGElement>(null), gridRef = useRef<SVGGElement>(null);
  const transform = useRef(d3.zoomIdentity);
  const [zoomed, setZoomed] = useState(false);
  const hexCache = useRef<{k: number; grid: HexGrid; key: unknown} | null>(null);

  const quadtree = useMemo(() => (model ? d3.quadtree<number>().x(i => bx[i]).y(i => by[i]).addAll(Array.from(model.rows)) : null), [model, bx, by]);

  const hexGrid = useCallback((k: number): HexGrid | null => {
    if (!model || e.display !== 'heatmap') return null;
    const key = `${e.hexRadius}|${bx.length}`;
    const c = hexCache.current;
    if (c && c.k === k && c.key === key && c.grid) return c.grid;
    // Bin in the zoomed content frame: fixed to the data while panning, constant screen size while zooming.
    const sx = new Float32Array(bx.length), sy = new Float32Array(by.length);
    for (let i = 0; i < bx.length; i++) { sx[i] = bx[i] * k; sy[i] = by[i] * k; }
    const grid = hexbin(sx, sy, model.rows, e.hexRadius);
    hexCache.current = {k, grid, key};
    return grid;
  }, [model, bx, by, e.display, e.hexRadius]);
  // Invalidate the hex cache whenever its inputs change.
  useEffect(() => { hexCache.current = null; }, [model, bx, by, e.hexRadius]);

  const drawAxes = useCallback((m: ScatterModel, k: number, tx: number, ty: number) => {
    const xs = zoomedScale(m.xUnit, plot.left, plot.width, k, tx, false);
    const ys = zoomedScale(m.yUnit, plot.top, plot.height, k, ty, true);
    const xTicks = Math.max(2, Math.floor(plot.width / 90)), yTicks = Math.max(2, Math.floor(plot.height / 60));
    // Only ticks inside the plot: under zoom the scale's range extends far beyond it.
    const xt = xs.ticks(xTicks).filter(v => xs(v) >= plot.left - 0.5 && xs(v) <= plot.left + plot.width + 0.5);
    const yt = ys.ticks(yTicks).filter(v => ys(v) >= plot.top - 0.5 && ys(v) <= plot.top + plot.height + 0.5);
    d3.select(gxRef.current!).attr('transform', `translate(0,${plot.top + plot.height})`)
      .call(d3.axisBottom(xs).tickValues(xt).tickFormat(tickFormatter(e.xScale === 'log')).tickSizeOuter(0))
      .call(g => g.select('.domain').remove());
    d3.select(gyRef.current!).attr('transform', `translate(${plot.left},0)`)
      .call(d3.axisLeft(ys).tickValues(yt).tickFormat(tickFormatter(e.yScale === 'log')).tickSizeOuter(0))
      .call(g => g.select('.domain').remove());
    const g = d3.select(gridRef.current!);
    g.selectAll<SVGLineElement, number>('line.gx').data(xt).join('line').attr('class', 'gx').attr('x1', d => xs(d)).attr('x2', d => xs(d)).attr('y1', plot.top).attr('y2', plot.top + plot.height);
    g.selectAll<SVGLineElement, number>('line.gy').data(yt).join('line').attr('class', 'gy').attr('y1', d => ys(d)).attr('y2', d => ys(d)).attr('x1', plot.left).attr('x2', plot.left + plot.width);
  }, [plot, e.xScale, e.yScale]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = fitCanvas(canvas, width, height);
    ctx.clearRect(0, 0, width, height);
    if (!model) return;
    const {k, x: tx, y: ty} = transform.current;
    const hex = hexGrid(k);
    const frame: Frame = {
      plot, k, tx, ty, model, bx, by, fills, opacity: e.opacity, groups, highlight, outline: !!model.sizeCol,
      hex, densityColor: hex ? densityColorFor(e.densityPalette, e.countScale, hex.maxCount) : null,
      clusters: clusters?.clusters ?? null, hulls, clusterColors,
    };
    drawLayers(ctx, e.display === 'heatmap' ? [hexbinLayer] : e.display === 'clusters' && clusters ? [pointsLayer, clusterLayer] : [pointsLayer], frame);
    drawAxes(model, k, tx, ty);
    if (hex) onDensity(hex.maxCount);
  }, [width, height, model, plot, bx, by, fills, e.opacity, e.display, e.densityPalette, e.countScale, groups, highlight, clusters, hulls, clusterColors, hexGrid, drawAxes, onDensity]);

  const scheduler = useMemo(() => frameScheduler(() => drawRef.current()), []);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => { scheduler.request(); }, [draw, scheduler]);
  useEffect(() => () => scheduler.cancel(), [scheduler]);

  // Zoom & pan: d3.zoom on the SVG overlay; the transform lives in a ref so frames never re-render React.
  const zoomBehavior = useMemo(() => d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.5, 200]), []);
  useEffect(() => {
    const svg = d3.select(svgRef.current!);
    zoomBehavior
      .extent([[plot.left, plot.top], [plot.left + plot.width, plot.top + plot.height]])
      .filter(ev => (!ev.ctrlKey || ev.type === 'wheel') && !ev.button && ev.type !== 'dblclick')
      .on('zoom', ev => {
        transform.current = ev.transform;
        setZoomed(ev.transform.k !== 1 || ev.transform.x !== 0 || ev.transform.y !== 0);
        onHover(null);
        scheduler.request();
      });
    svg.call(zoomBehavior).on('dblclick.reset', () => svg.transition().duration(350).call(zoomBehavior.transform, d3.zoomIdentity));
    return () => { svg.on('.zoom', null).on('dblclick.reset', null); };
  }, [zoomBehavior, plot, scheduler, onHover]);
  useEffect(() => { d3.select(svgRef.current!).call(zoomBehavior.transform, d3.zoomIdentity); }, [resetKey, zoomBehavior]);

  const onMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.buttons) return;
    const [mx, my] = d3.pointer(ev.nativeEvent, svgRef.current);
    if (!model || mx < plot.left || mx > plot.left + plot.width || my < plot.top || my > plot.top + plot.height) { if (hover) onHover(null); return; }
    const {k, x: tx, y: ty} = transform.current;
    if (e.display === 'heatmap') {
      const bin = hexGrid(k)?.at(mx - plot.left - tx, my - plot.top - ty);
      onHover(bin ? {kind: 'bin', bin, x: mx, y: my, k} : null);
      return;
    }
    const px = (mx - plot.left - tx) / k, py = (my - plot.top - ty) / k;
    const row = quadtree?.find(px, py, (10 + (model.sizeCol ? e.maxRadius : e.pointRadius)) / k);
    onHover(row != null ? {kind: 'point', row, x: mx, y: my} : null);
  };

  // Hover marker in screen space.
  const {k, x: tx, y: ty} = transform.current;
  let marker: React.ReactNode = null;
  if (hover?.kind === 'point' && model) {
    const cx = plot.left + tx + k * bx[hover.row], cy = plot.top + ty + k * by[hover.row];
    marker = <circle className="hover-ring" cx={cx} cy={cy} r={model.radius[hover.row] + 3} />;
  } else if (hover?.kind === 'bin') {
    const pts = hexCorners(e.hexRadius).map(([dx, dy]) => `${plot.left + tx + hover.bin.x + dx},${plot.top + ty + hover.bin.y + dy}`).join(' ');
    marker = <polygon className="hover-ring" points={pts} />;
  }

  const xLabel = model ? `${model.xCol.label}${model.xCol.unit ? ` (${model.xCol.unit})` : ''}${e.xScale === 'log' ? ' · log' : ''}` : '';
  const yLabel = model ? `${model.yCol.label}${model.yCol.unit ? ` (${model.yCol.unit})` : ''}${e.yScale === 'log' ? ' · log' : ''}` : '';

  return (
    <>
      {/* Back to front: grid (SVG) · marks (canvas) · axes, hover and pointer events (SVG). */}
      <svg width={width} height={height} className="plot-back" aria-hidden="true">
        <rect className="plot-bg" x={plot.left} y={plot.top} width={plot.width} height={plot.height} />
        <g ref={gridRef} className="grid" />
      </svg>
      <canvas ref={canvasRef} className="plot-canvas" aria-hidden="true" />
      <svg ref={svgRef} width={width} height={height} className="plot-overlay" role="img" aria-label={model ? `Scatterplot of ${yLabel} against ${xLabel}` : 'Scatterplot'}
        onPointerMove={onMove} onPointerLeave={() => onHover(null)}>
        <rect className="frame" x={plot.left} y={plot.top} width={plot.width} height={plot.height} />
        <g ref={gxRef} className="axis" />
        <g ref={gyRef} className="axis" />
        <text className="axis-label" x={plot.left + plot.width / 2} y={height - 8} textAnchor="middle">{xLabel}</text>
        <text className="axis-label" transform={`translate(16,${plot.top + plot.height / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
        {marker}
      </svg>
      {zoomed && <button type="button" className="reset-zoom" onClick={() => d3.select(svgRef.current!).transition().duration(350).call(zoomBehavior.transform, d3.zoomIdentity)}>Reset zoom</button>}
    </>
  );
}
