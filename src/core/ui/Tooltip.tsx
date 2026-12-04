import type {ReactNode} from 'react';

export interface TooltipRow { label: string; value: string; swatch?: string }

/** Positioned inside the chart host; flips to stay within it. */
export function Tooltip({x, y, hostWidth, hostHeight, title, rows, footer}: {x: number; y: number; hostWidth: number; hostHeight: number; title: string; rows: TooltipRow[]; footer?: ReactNode}) {
  const W = 250, flipX = x + 16 + W > hostWidth, flipY = y + 16 + 40 + rows.length * 20 > hostHeight;
  return (
    <div className="tooltip" role="status" style={{left: flipX ? x - 16 - W : x + 16, top: flipY ? undefined : y + 12, bottom: flipY ? hostHeight - y + 12 : undefined, width: W}}>
      <strong>{title}</strong>
      <dl>
        {rows.map(r => <div key={r.label}><dt>{r.swatch && <i style={{background: r.swatch}} />}{r.label}</dt><dd>{r.value}</dd></div>)}
      </dl>
      {footer && <small>{footer}</small>}
    </div>
  );
}
