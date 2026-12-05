import type {ReactNode} from 'react';
import type {ChannelChoice} from '../encoding/channels.ts';
import {CATEGORICAL_PALETTES, SEQUENTIAL_PALETTES} from '../encoding/palettes.ts';
import {Mini} from './Mini.tsx';
import {OPTION_TITLES} from './titles.ts';

/** Choice button; disabled choices stay discoverable and explain how to enable them. */
export function Choice({label, active, hint = '', help = '', title, onClick, children}: {label: string; active: boolean; hint?: string; help?: string; title?: string; onClick: () => void; children?: ReactNode}) {
  const disabled = !!hint;
  return (
    <span className="choice" data-hint={disabled ? hint : undefined} data-help={!disabled && help ? help : undefined} tabIndex={disabled ? 0 : undefined} aria-label={disabled ? `${label}. ${hint}` : undefined}>
      <button type="button" disabled={disabled} aria-pressed={active} className={active ? 'active' : ''} onClick={onClick} title={!disabled && !help ? title ?? label : undefined}>
        {children}<span>{label}</span>
      </button>
    </span>
  );
}

export function Group<T extends string | number>({title, items, value, reason = () => '', help = () => '', titles = {}, onChange, cards = false, schematics = false, note}: {
  title: string; items: [T, string][]; value: T; reason?: (v: T) => string; help?: (v: T) => string; titles?: Partial<Record<string, string>>; onChange: (v: T) => void; cards?: boolean; schematics?: boolean; note?: string;
}) {
  const allOff = items.every(([v]) => reason(v));
  return (
    <fieldset className={`${allOff ? 'inactive' : ''}${title ? '' : ' sub'}`}>
      {title && <legend>{title}</legend>}
      <div className={cards ? 'cards' : 'segments'}>
        {items.map(([v, label]) => (
          <Choice key={String(v)} label={label} active={value === v && !reason(v)} hint={reason(v)} help={help(v)} title={titles[String(v)] ?? OPTION_TITLES[String(v)] ?? label} onClick={() => onChange(v)}>
            {(cards || schematics) && <Mini kind={String(v)} compact={!cards} />}
          </Choice>
        ))}
      </div>
      {allOff && <span className="reason">{reason(items[0][0])}</span>}
      {note && !allOff && <span className="reason">{note}</span>}
    </fieldset>
  );
}

/** Column picker for one channel; unusable columns stay listed, disabled, with the reason. */
export function ColumnSelect({title, value, choices, onChange, noneLabel, disabled = '', children}: {
  title: string; value: string | null; choices: ChannelChoice[]; onChange: (id: string | null) => void; noneLabel?: string; disabled?: string; children?: ReactNode;
}) {
  return (
    <fieldset className={disabled ? 'inactive' : ''}>
      <legend>{title}</legend>
      <select className="measure-select" aria-label={title} value={value ?? ''} disabled={!!disabled} onChange={e => onChange(e.target.value || null)}>
        {noneLabel != null && <option value="">{noneLabel}</option>}
        {choices.map(c => <option key={c.id} value={c.id} disabled={!!c.reason} title={c.reason || undefined}>{c.label}{c.reason ? ' — n/a' : ''}</option>)}
      </select>
      {disabled ? <span className="reason">{disabled}</span> : null}
      {children}
    </fieldset>
  );
}

export function Slider({label, value, min, max, step, format = String, onChange, disabled}: {label: string; value: number; min: number; max: number; step: number; format?: (v: number) => string; onChange: (v: number) => void; disabled?: string}) {
  return (
    <label className={`slider-control ${disabled ? 'off' : ''}`} title={disabled || undefined}>
      {label} <output>{format(value)}</output>
      <input aria-label={label} type="range" min={min} max={max} step={step} value={value} disabled={!!disabled} onChange={e => onChange(+e.target.value)} />
    </label>
  );
}

export function Palettes({kind, value, onChange, disabled = ''}: {kind: 'categorical' | 'sequential'; value: string; onChange: (id: string) => void; disabled?: string}) {
  const list = kind === 'categorical'
    ? CATEGORICAL_PALETTES.map(p => ({id: p.id, label: p.label, stops: p.colors.slice(0, 6), steps: true}))
    : SEQUENTIAL_PALETTES.map(p => ({id: p.id, label: p.label, stops: [0, 0.25, 0.5, 0.75, 1].map(p.interpolate), steps: false}));
  return (
    <div className="palettes" role="group" aria-label="Palette">
      {list.map(p => (
        <span key={p.id} className="choice" data-hint={disabled || undefined} tabIndex={disabled ? 0 : undefined}>
          <button type="button" className={`swatch ${value === p.id && !disabled ? 'active' : ''}`} disabled={!!disabled} aria-pressed={value === p.id} aria-label={p.label} title={disabled ? undefined : `${p.label} palette`} onClick={() => onChange(p.id)}>
            <i style={{background: p.steps
              ? `linear-gradient(90deg,${p.stops.map((c, i) => `${c} ${(i / p.stops.length) * 100}% ${((i + 1) / p.stops.length) * 100}%`).join(',')})`
              : `linear-gradient(90deg,${p.stops.join(',')})`}} />
          </button>
        </span>
      ))}
    </div>
  );
}
