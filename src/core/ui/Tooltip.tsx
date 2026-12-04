import type {ReactNode} from 'react';

export interface TooltipRow { label: string; value: string; swatch?: string }

/**
 * Docked tooltip: always at the top centre of the chart (no jumping with the pointer).
 * Render it inside a `.tooltip-dock`, which sticks to the top of the scrolling view.
 */
export function Tooltip({title, rows, footer}: {title: string; rows: TooltipRow[]; footer?: ReactNode}) {
  return (
    <div className="tooltip docked" role="status" aria-live="polite">
      <div className="tooltip-head"><strong>{title}</strong>{footer && <small>{footer}</small>}</div>
      <dl>
        {rows.map(r => <div key={r.label}><dt>{r.swatch && <i style={{background: r.swatch}} />}{r.label}</dt><dd>{r.value}</dd></div>)}
      </dl>
    </div>
  );
}
