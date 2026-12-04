import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {loadDataset, loadManifest} from './core/data/load.ts';
import type {DatasetEntry} from './core/data/manifest.ts';
import type {Table} from './core/data/types.ts';
import {Tooltip} from './core/ui/Tooltip.tsx';
import {asHighlight, EMPTY, type Selection} from './core/encoding/selection.ts';
import {ScatterControls} from './charts/scatterplot/ScatterControls.tsx';
import {ScatterLegends} from './charts/scatterplot/ScatterLegends.tsx';
import {ScatterplotView, type Hover} from './charts/scatterplot/ScatterplotView.tsx';
import {DEFAULT_SETTINGS, resolve, type ScatterSettings} from './charts/scatterplot/spec.ts';
import {describe, tooltipContent} from './charts/scatterplot/tooltip.ts';
import {useScatter} from './charts/scatterplot/useScatter.ts';

export default function App() {
  const [manifest, setManifest] = useState<DatasetEntry[]>([]);
  const [datasetId, setDatasetId] = useState('');
  const [table, setTable] = useState<Table | null>(null);
  const [error, setError] = useState('');
  // Settings outlive datasets: choices that still make sense carry over.
  const [settings, setSettings] = useState<ScatterSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    loadManifest().then(m => { setManifest(m); setDatasetId(m.find(x => x.status === 'ready')?.id ?? ''); }).catch(e => setError(String(e.message)));
  }, []);
  const entry = manifest.find(m => m.id === datasetId);
  useEffect(() => {
    if (!entry || entry.status !== 'ready') return;
    setTable(null);
    loadDataset(entry).then(setTable).catch(e => setError(`Could not load ${entry.title}: ${e.message}`));
  }, [entry]);

  return (
    <>
      <header>
        <div className="brand"><img src={`${import.meta.env.BASE_URL}scatter.svg`} alt="" width={27} height={27} /><h1>Scatterplot Vis Explorer</h1></div>
        <label className="dataset-picker"><span>DATASET</span>
          <select value={datasetId} onChange={e => setDatasetId(e.target.value)}>
            {manifest.map(m => <option key={m.id} value={m.id} disabled={m.status !== 'ready'}>{m.title}{m.status !== 'ready' ? ' — data not prepared' : ''}</option>)}
          </select>
        </label>
      </header>
      {error ? <main><div className="status">{error}</div></main>
        : table && entry ? <Explorer key={entry.id} table={table} entry={entry} s={settings} setS={setSettings} />
        : <main><div className="status">Loading…</div></main>}
    </>
  );
}

function Explorer({table, entry, s, setS}: {table: Table; entry: DatasetEntry; s: ScatterSettings; setS: (f: (s: ScatterSettings) => ScatterSettings) => void}) {
  const hints = entry.defaults?.scatterplot ?? {};
  const r = resolve(table, s, hints);
  const {e} = r;
  const set = useCallback(<K extends keyof ScatterSettings>(k: K, v: ScatterSettings[K]) => setS(p => ({...p, [k]: v})), [setS]);

  const hostRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  useLayoutEffect(() => {
    const el = hostRef.current!;
    const ro = new ResizeObserver(([en]) => setWidth(Math.round(en.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const state = useScatter(table, r, width);
  const height = state.layout.height;
  const [hover, setHover] = useState<Hover>(null);
  const onHover = useCallback((h: Hover) => setHover(h), []);
  const [maxCount, setMaxCount] = useState(0);
  const onDensity = useCallback((n: number) => setMaxCount(n), []);

  // Legend click highlights one entry; cleared whenever the colour meaning changes.
  const [selected, setSelected] = useState<Selection>(EMPTY);
  const colorKey = `${e.colorSource}|${e.color}|${e.palette}|${state.clusters?.clusters.length ?? 0}`;
  useEffect(() => setSelected(EMPTY), [colorKey]);
  const highlight = useMemo(() => asHighlight(selected), [selected]);

  const resetKey = `${e.x}|${e.y}|${e.xScale}|${e.yScale}|${e.facet}|${width}`;
  const {title, subtitle} = describe(state, r, table);
  const tip = hover && state.model ? tooltipContent(hover, table, state, r) : null;

  return (
    <div className="workspace">
      <aside>
        <ScatterControls table={table} r={r} set={set} />
        <p className="panel-foot">Each choice redraws the same data.</p>
        <p className="data-source-link">© 2026 Peter Bak · <a href="https://visualanalytics.co.il" target="_blank" rel="noopener noreferrer">VisualAnalytics</a></p>
      </aside>
      <main>
        <section className="chart-card">
          {/* Docked over the heading (not the plot), sticky while scrolling facet grids. */}
          <div className="tooltip-dock">{tip && <Tooltip title={tip.title} rows={tip.rows} footer={tip.footer} />}</div>
          <div className="chart-heading">
            <div><h2>{title}</h2><p>{subtitle}</p></div>
            <span>{entry.title}</span>
          </div>
          <div className="chart-host" ref={hostRef} style={{height}}>
            <ScatterplotView width={width} state={state} resolved={r} highlight={highlight} resetKey={resetKey} hover={hover} onHover={onHover} onDensity={onDensity} />
          </div>
          <ScatterLegends state={state} r={r} selected={selected} onSelect={setSelected} maxCount={maxCount} />
          <p className="chart-hint">Hover for values · Scroll to zoom, drag to pan, double-click to reset{e.facet ? ' (all panels together)' : ''} · Click legend entries to highlight them</p>
        </section>
        <footer>
          <span>{entry.description}{entry.source && <> · {entry.sourceUrl ? <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">{entry.source}</a> : entry.source}</>}{entry.attribution && ` · ${entry.attribution}`}{entry.license && ` · ${entry.license}`}</span>
          {entry.note && <span>{entry.note}</span>}
        </footer>
      </main>
    </div>
  );
}
