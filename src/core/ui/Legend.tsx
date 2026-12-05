import * as d3 from 'd3';
import {useState} from 'react';
import type {CategoryEntry} from '../encoding/scales.ts';
import {formatCount} from '../encoding/format.ts';
import {EMPTY, toggle, type Selection} from '../encoding/selection.ts';

/**
 * Category swatches. With `onChange`, clicking entries builds a multi-selection (highlight);
 * long lists collapse to the first entries with a "show all" toggle.
 */
export function CategoryLegend({title, entries, missing = 0, selected = EMPTY, onChange, collapseAt = 24, note}: {
  title: string; entries: CategoryEntry[]; missing?: number; selected?: Selection; onChange?: (next: Selection) => void; collapseAt?: number; note?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!entries.length) return null;
  const shown = open || entries.length <= collapseAt ? entries : entries.slice(0, collapseAt - 4);
  const codes = entries.map(e => e.code);
  const any = selected.size > 0;
  return (
    <div className="legend wide">
      <div className="legend-title">
        {title} <span className="quiet">{note ?? `${entries.length} groups`}</span>
        {onChange && (any
          ? <button type="button" className="legend-clear" title="Clear highlight" onClick={() => onChange(EMPTY)}>{selected.size} selected · Clear</button>
          : <span className="quiet legend-help">Click entries to highlight (multi-select)</span>)}
      </div>
      <div className="cat-legend" role="group" aria-label={`${title} highlight`}>
        {shown.map(c => {
          const on = selected.has(c.code);
          return (
            <button type="button" key={c.code} aria-pressed={onChange ? on : undefined} className={!any ? '' : on ? 'on' : 'off'} title={onChange ? (on ? `Remove ${c.label} from highlight` : `Highlight ${c.label}`) : undefined}
              onClick={onChange ? () => onChange(toggle(selected, c.code, codes)) : undefined} disabled={!onChange}>
              <i style={{background: c.color}} />{c.label} <small>{formatCount(c.count)}</small>
            </button>
          );
        })}
        {missing > 0 && <span className="missing"><i />Missing <small>{formatCount(missing)}</small></span>}
        {entries.length > collapseAt && <button type="button" className="more" title={open ? 'Show fewer entries' : 'Show all entries'} onClick={() => setOpen(o => !o)}>{open ? 'Show fewer' : `+ ${entries.length - shown.length} more`}</button>}
      </div>
    </div>
  );
}

/** Continuous ramp legend with ticks in data units. */
export function RampLegend({title, domain, color, format, scale = 'linear'}: {title: string; domain: [number, number]; color: (v: number) => string; format: (v: number) => string; scale?: 'linear' | 'sqrt' | 'log'}) {
  const W = 300, [lo, hi] = domain;
  const x = (scale === 'log' ? d3.scaleLog().domain([Math.max(lo, 1), Math.max(hi, 2)]) : scale === 'sqrt' ? d3.scaleSqrt().domain([lo, hi]) : d3.scaleLinear().domain([lo, hi])).range([0, W]);
  const ticks = (x.ticks(4) as number[]).filter(t => t >= x.domain()[0] && t <= x.domain()[1]);
  return (
    <div className="legend">
      <div className="legend-title">{title}</div>
      <svg viewBox={`-6 0 ${W + 12} 30`} role="img" aria-label={`${title} from ${format(lo)} to ${format(hi)}`}>
        {d3.range(60).map(i => <rect key={i} x={(W * i) / 60} y={2} width={W / 60 + 0.4} height={9} fill={color(x.invert((W * (i + 0.5)) / 60))} />)}
        {ticks.map((t, i) => <g key={i}><line x1={x(t)} x2={x(t)} y1={11} y2={14} stroke="#827c76" /><text x={x(t)} y={25} textAnchor="middle">{format(t)}</text></g>)}
      </svg>
    </div>
  );
}

/** Reference circles drawn at the chart's own pixel scale so they match the marks. */
export function SizeLegend({title, items}: {title: string; items: {label: string; r: number}[]}) {
  if (!items.length) return null;
  const maxR = d3.max(items, d => d.r) ?? 10, H = Math.max(20, maxR * 2 + 4);
  let x = 4;
  return (
    <div className="legend">
      <div className="legend-title">{title}</div>
      <svg className="exact" width={300} height={H + 16} viewBox={`0 0 300 ${H + 16}`} role="img" aria-label="Size legend">
        {items.map((d, i) => { const cx = x + d.r; x += d.r * 2 + 40; return <g key={i}><circle cx={cx} cy={H - d.r} r={d.r} fill="none" stroke="#625d58" /><text x={cx} y={H + 13} textAnchor="middle">{d.label}</text></g>; })}
      </svg>
    </div>
  );
}
