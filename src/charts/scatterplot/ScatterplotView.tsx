import * as d3 from 'd3';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {fitCanvas, frameScheduler} from '../../core/render/canvas.ts';
import {sameItem} from '../../core/data/identity.ts';
import {clipSegment, fitLabel} from './fitLine.ts';
import {drawLayers} from '../../core/render/layers.ts';
import {formatNumber, formatterFor} from '../../core/encoding/format.ts';
import {sequentialPalette} from '../../core/encoding/palettes.ts';
import {hexbin, hexCorners, type HexBin, type HexGrid} from './analytics/hexbin.ts';
import {clusterLayer} from './layers/clusters.ts';
import type {Frame} from './layers/frame.ts';
import {hexbinLayer} from './layers/hexbins.ts';
import {pointsLayer} from './layers/points.ts';
import type {Resolved} from './spec.ts';
import type {ScatterState} from './useScatter.ts';

export type Hover = {kind: 'point'; row: number; panel: number; x: number; y: number; linked: number[]} | {kind: 'bin'; bin: HexBin; panel: number; x: number; y: number; k: number} | null;

/** Screen-space d3 scale covering only the visible part of the plot under the current zoom. */
function zoomedScale(unit: d3.ScaleContinuousNumeric<number, number>, start: number, length: number, k: number, t: number, flip: boolean) {
  const a = start + t, b = start + t + k * length;
  const full = unit.copy().range(flip ? [b, a] : [a, b]);
  const [lo, hi] = flip ? [start + length, start] : [start, start + length];
  return unit.copy().domain([full.invert(lo), full.invert(hi)]).range([lo, hi]);
}

/** Log ticks are labelled at 1-2-5 only, so dense log grids stay readable. */
function tickFormatter(isLog: boolean, format: (v: number) => string = formatNumber) {
  return (v: d3.NumberValue) => {
    const n = +v;
    if (!isLog) return format(n);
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
  state: ScatterState;
  resolved: Resolved;
  highlight: Set<number> | null;
  /** Changing it resets zoom (new axes or scales). */
  resetKey: string;
  onHover: (h: Hover) => void;
  hover: Hover;
  onDensity: (maxCount: number) => void;
}

type Zoomable = Element & {__zoom?: d3.ZoomTransform};

/**
 * One canvas and one SVG for all panels. Every panel has the same size, so base positions are
 * shared and only the panel origin differs. Zoom and pan are linked: one transform for all panels.
 */
export function ScatterplotView({width, state, resolved, highlight, resetKey, onHover, hover, onDensity}: Props) {
  const {e} = resolved;
  const {model, facets, layout, bx, by, clusters, hulls, fills, clusterColors, groups} = state;
  const height = layout.height;
  const {plotWidth: pw, plotHeight: ph, panels} = layout;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const axesRef = useRef<SVGGElement>(null), gridRef = useRef<SVGGElement>(null), fitRef = useRef<SVGGElement>(null);
  const transform = useRef(d3.zoomIdentity);
  const [zoomed, setZoomed] = useState(false);
  const hexCache = useRef<{k: number; grids: HexGrid[]; max: number} | null>(null);

  const quadtrees = useMemo(() => facets.map(f => d3.quadtree<number>().x(i => bx[i]).y(i => by[i]).addAll(Array.from(f.rows))), [facets, bx, by]);

  // Hexbins per panel, in the zoomed content frame; one colour scale (shared max) across panels.
  useEffect(() => { hexCache.current = null; }, [facets, bx, by, e.hexRadius]);
  const hexGrids = useCallback((k: number): {grids: HexGrid[]; max: number} | null => {
    if (!model || e.display !== 'heatmap') return null;
    const c = hexCache.current;
    if (c && c.k === k) return c;
    const sx = new Float32Array(bx.length), sy = new Float32Array(by.length);
    for (let i = 0; i < bx.length; i++) { sx[i] = bx[i] * k; sy[i] = by[i] * k; }
    const grids = facets.map(f => hexbin(sx, sy, f.rows, e.hexRadius));
    hexCache.current = {k, grids, max: d3.max(grids, g => g.maxCount) ?? 0};
    return hexCache.current;
  }, [model, facets, bx, by, e.display, e.hexRadius]);

  const drawAxes = useCallback((k: number, tx: number, ty: number) => {
    if (!model) return;
    const xTicks = Math.max(2, Math.floor(pw / 90)), yTicks = Math.max(2, Math.floor(ph / 55));
    const axes = d3.select(axesRef.current!), grid = d3.select(gridRef.current!);
    const data = panels.map((p, i) => ({p, i, firstCol: i % layout.cols === 0}));
    // Same scales for every panel (shifted by its origin), so ticks are computed once.
    const xs0 = zoomedScale(model.xUnit, 0, pw, k, tx, false), ys0 = zoomedScale(model.yUnit, 0, ph, k, ty, true);
    const xt = xs0.ticks(xTicks).filter(v => xs0(v) >= -0.5 && xs0(v) <= pw + 0.5);
    const yt = ys0.ticks(yTicks).filter(v => ys0(v) >= -0.5 && ys0(v) <= ph + 0.5);
    axes.selectAll<SVGGElement, typeof data[number]>('g.xa').data(data).join('g').attr('class', 'axis xa')
      .attr('transform', d => `translate(${d.p.left},${d.p.top + ph})`)
      .call(g => g.call(d3.axisBottom(xs0).tickValues(xt).tickFormat(tickFormatter(e.xScale === 'log', formatterFor(model.xCol))).tickSizeOuter(0)).call(s => s.select('.domain').remove()));
    axes.selectAll<SVGGElement, typeof data[number]>('g.ya').data(data.filter(d => d.firstCol)).join('g').attr('class', 'axis ya')
      .attr('transform', d => `translate(${d.p.left},${d.p.top})`)
      .call(g => g.call(d3.axisLeft(ys0).tickValues(yt).tickFormat(tickFormatter(e.yScale === 'log', formatterFor(model.yCol))).tickSizeOuter(0)).call(s => s.select('.domain').remove()));
    grid.selectAll<SVGGElement, typeof data[number]>('g.pg').data(data).join('g').attr('class', 'pg')
      .attr('transform', d => `translate(${d.p.left},${d.p.top})`)
      .each(function () {
        const g = d3.select(this);
        g.selectAll<SVGLineElement, number>('line.gx').data(xt).join('line').attr('class', 'gx').attr('x1', d => xs0(d)).attr('x2', d => xs0(d)).attr('y1', 0).attr('y2', ph);
        g.selectAll<SVGLineElement, number>('line.gy').data(yt).join('line').attr('class', 'gy').attr('y1', d => ys0(d)).attr('y2', d => ys0(d)).attr('x1', 0).attr('x2', pw);
      });
  }, [model, panels, pw, ph, layout.cols, e.xScale, e.yScale]);

  // Least-squares line per panel, drawn in plotted units (straight on screen, also on log axes),
  // clipped to the panel, labelled along the line with its formula and r².
  const drawFits = useCallback((k: number, tx: number, ty: number) => {
    const g = d3.select(fitRef.current!);
    const fits = state.fits;
    if (!model || !fits) { g.selectAll('*').remove(); return; }
    const xs0 = zoomedScale(model.xUnit, 0, pw, k, tx, false), ys0 = zoomedScale(model.yUnit, 0, ph, k, ty, true);
    const xLog = e.xScale === 'log', yLog = e.yScale === 'log';
    const tOf = (v: number, log: boolean) => (log ? Math.log10(v) : v), vOf = (t: number, log: boolean) => (log ? 10 ** t : t);
    const data = panels.map((p, i) => {
      const f = fits[i];
      if (!f) return {p, i, seg: null as null | number[], label: ''};
      const yAt = (sx: number) => ys0(vOf(f.slope * tOf(xs0.invert(sx), xLog) + f.intercept, yLog));
      // Endpoints well outside the panel, then clip to it.
      const raw = [-pw, yAt(-pw), 2 * pw, yAt(2 * pw)] as [number, number, number, number];
      const seg = raw.every(Number.isFinite) ? clipSegment(raw, pw, ph) : null;
      return {p, i, seg, label: fitLabel(f, xLog, yLog)};
    });
    const items = g.selectAll<SVGGElement, typeof data[number]>('g.fit').data(data).join(enter => { const n = enter.append('g').attr('class', 'fit'); n.append('line'); n.append('text'); return n; })
      .attr('transform', d => `translate(${d.p.left},${d.p.top})`)
      .style('display', d => (d.seg ? null : 'none'));
    items.select('line').attr('x1', d => d.seg?.[0] ?? 0).attr('y1', d => d.seg?.[1] ?? 0).attr('x2', d => d.seg?.[2] ?? 0).attr('y2', d => d.seg?.[3] ?? 0);
    items.select<SVGTextElement>('text').text(d => d.label).each(function (d) {
      if (!d.seg) return;
      const [x1, y1, x2, y2] = d.seg;
      const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      const w = this.getComputedTextLength();
      // Centred near the far end of the visible segment, kept inside the panel.
      const len = Math.hypot(x2 - x1, y2 - y1), t = len > 0 ? Math.min(0.97, Math.max(0.5, 1 - (w / 2 + 8) / len)) : 0.5;
      const cx = x1 + (x2 - x1) * t, cy = y1 + (y2 - y1) * t;
      d3.select(this).attr('transform', `translate(${cx},${cy}) rotate(${angle})`).attr('text-anchor', 'middle').attr('dy', -6);
    });
  }, [model, state.fits, panels, pw, ph, e.xScale, e.yScale]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = fitCanvas(canvas, width, height);
    ctx.clearRect(0, 0, width, height);
    if (!model) return;
    const {k, x: tx, y: ty} = transform.current;
    const hex = hexGrids(k);
    const densityColor = hex ? densityColorFor(e.densityPalette, e.countScale, hex.max) : null;
    const layers = e.display === 'heatmap' ? [hexbinLayer] : e.display === 'clusters' && clusters ? [pointsLayer, clusterLayer] : [pointsLayer];
    facets.forEach((f, i) => {
      const frame: Frame = {
        plot: panels[i], k, tx, ty, model, panel: i, rows: f.rows, bx, by, fills, opacity: e.opacity, groups, highlight, outline: !!model.sizeCol,
        hex: hex?.grids[i] ?? null, densityColor, clusters: clusters?.clusters ?? null, hulls, clusterColors,
      };
      drawLayers(ctx, layers, frame);
    });
    drawAxes(k, tx, ty);
    drawFits(k, tx, ty);
    if (hex) onDensity(hex.max);
  }, [drawFits, width, height, model, facets, panels, bx, by, fills, e.opacity, e.display, e.densityPalette, e.countScale, groups, highlight, clusters, hulls, clusterColors, hexGrids, drawAxes, onDensity]);

  const drawRef = useRef(draw);
  drawRef.current = draw;
  const scheduler = useMemo(() => frameScheduler(() => drawRef.current()), []);
  useEffect(() => { scheduler.request(); }, [draw, scheduler]);
  useEffect(() => () => scheduler.cancel(), [scheduler]);

  // Linked zoom: d3.zoom on each panel's hit area (pointer in panel coordinates); a zoom in one
  // panel is copied to the others' stored transform so the next gesture anywhere continues from it.
  const zoomBehavior = useMemo(() => d3.zoom<SVGGElement, unknown>().scaleExtent([0.5, 200]), []);
  const syncing = useRef(false);
  useEffect(() => {
    const hits = d3.select(svgRef.current!).selectAll<SVGGElement, unknown>('g.hit');
    zoomBehavior
      .extent([[0, 0], [pw, ph]])
      .filter(ev => (!ev.ctrlKey || ev.type === 'wheel') && !ev.button && ev.type !== 'dblclick')
      .on('zoom', ev => {
        transform.current = ev.transform;
        if (!syncing.current) hits.each(function () { (this as Zoomable).__zoom = ev.transform; });
        setZoomed(ev.transform.k !== 1 || ev.transform.x !== 0 || ev.transform.y !== 0);
        onHover(null);
        scheduler.request();
      });
    hits.call(zoomBehavior).on('dblclick.reset', () => resetZoom(true));
    return () => { hits.on('.zoom', null).on('dblclick.reset', null); };
  }, [zoomBehavior, pw, ph, panels.length, scheduler, onHover]); // eslint-disable-line react-hooks/exhaustive-deps
  const resetZoom = (animate: boolean) => {
    const hits = d3.select(svgRef.current!).selectAll<SVGGElement, unknown>('g.hit');
    const first = hits.filter((_, i) => i === 0);
    hits.each(function () { (this as Zoomable).__zoom = d3.zoomIdentity; });
    if (animate) { first.transition().duration(350).call(zoomBehavior.transform, d3.zoomIdentity); }
    else first.call(zoomBehavior.transform, d3.zoomIdentity);
  };
  useEffect(() => { resetZoom(false); }, [resetKey, panels.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const panelAt = (mx: number, my: number) => panels.findIndex(p => mx >= p.left && mx <= p.left + p.width && my >= p.top && my <= p.top + p.height);
  const onMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (ev.buttons) return;
    const [mx, my] = d3.pointer(ev.nativeEvent, svgRef.current);
    const pi = model ? panelAt(mx, my) : -1;
    if (pi < 0) { if (hover) onHover(null); return; }
    const p = panels[pi];
    const {k, x: tx, y: ty} = transform.current;
    if (e.display === 'heatmap') {
      const bin = hexGrids(k)?.grids[pi]?.at(mx - p.left - tx, my - p.top - ty);
      onHover(bin ? {kind: 'bin', bin, panel: pi, x: mx, y: my, k} : null);
      return;
    }
    const px = (mx - p.left - tx) / k, py = (my - p.top - ty) / k;
    const row = quadtrees[pi]?.find(px, py, (10 + (model!.sizeCol ? e.maxRadius : e.pointRadius)) / k);
    // Same item (same id) elsewhere: other panels when faceted, or other rows in the same chart.
    const linked = row != null ? sameItem(state.ids, row).filter(r => state.rowPanel[r] >= 0) : [];
    onHover(row != null ? {kind: 'point', row, panel: pi, x: mx, y: my, linked} : null);
  };

  const {k, x: tx, y: ty} = transform.current;
  let marker: React.ReactNode = null;
  if (hover?.kind === 'point' && model && panels[hover.panel]) {
    const ring = (r: number, cls: string) => {
      const q = panels[state.rowPanel[r]];
      if (!q) return null;
      const cx = q.left + tx + k * bx[r], cy = q.top + ty + k * by[r];
      if (cx < q.left || cx > q.left + q.width || cy < q.top || cy > q.top + q.height) return null;
      return <circle key={`${cls}${r}`} className={cls} cx={cx} cy={cy} r={model.radius[r] + 3} />;
    };
    marker = <>{hover.linked.map(r => ring(r, 'hover-ring linked'))}{ring(hover.row, 'hover-ring')}</>;
  } else if (hover?.kind === 'bin' && panels[hover.panel]) {
    const p = panels[hover.panel];
    const pts = hexCorners(e.hexRadius).map(([dx, dy]) => `${p.left + tx + hover.bin.x + dx},${p.top + ty + hover.bin.y + dy}`).join(' ');
    marker = <polygon className="hover-ring" points={pts} />;
  }

  const xLabel = model ? `${model.xCol.label}${model.xCol.unit ? ` (${model.xCol.unit})` : ''}${e.xScale === 'log' ? ' · log' : ''}` : '';
  const yLabel = model ? `${model.yCol.label}${model.yCol.unit ? ` (${model.yCol.unit})` : ''}${e.yScale === 'log' ? ' · log' : ''}` : '';
  const gridBottom = panels.length ? Math.max(...panels.map(p => p.top + p.height)) : height;

  return (
    <>
      {/* Back to front: panel backgrounds and grid (SVG) · marks (canvas) · axes, titles, hover and pointer events (SVG). */}
      <svg width={width} height={height} className="plot-back" aria-hidden="true">
        {panels.map((p, i) => <rect key={i} className="plot-bg" x={p.left} y={p.top} width={p.width} height={p.height} />)}
        <g ref={gridRef} className="grid" />
      </svg>
      <canvas ref={canvasRef} className="plot-canvas" aria-hidden="true" />
      <svg ref={svgRef} width={width} height={height} className="plot-overlay" role="img" aria-label={model ? `Scatterplot of ${yLabel} against ${xLabel}${state.facetLabel ? `, one panel per ${state.facetLabel}` : ''}` : 'Scatterplot'}
        onPointerMove={onMove} onPointerLeave={() => onHover(null)}>
        {panels.map((p, i) => (
          <g key={i} className="hit" transform={`translate(${p.left},${p.top})`}>
            <rect className="frame" width={p.width} height={p.height} />
          </g>
        ))}
        {layout.titled && facets.map((f, i) => panels[i] && (
          <text key={i} className="panel-title" x={panels[i].left} y={panels[i].top - 7}>{f.title} <tspan>{f.rows.length.toLocaleString('en')}</tspan></text>
        ))}
        <g ref={axesRef} />
        <g ref={fitRef} className="fits" />
        <text className="axis-label" x={layout.panels[0] ? panels[0].left + (width - panels[0].left - 18) / 2 : 0} y={height - 8} textAnchor="middle">{xLabel}</text>
        <text className="axis-label" transform={`translate(16,${(panels[0]?.top ?? 0) + (gridBottom - (panels[0]?.top ?? 0)) / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>
        {marker}
      </svg>
      {zoomed && <button type="button" className="reset-zoom" title="Back to the full view (or double-click the chart)" onClick={() => resetZoom(true)}>Reset zoom</button>}
    </>
  );
}
