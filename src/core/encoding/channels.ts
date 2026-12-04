import {categoryView} from './categories.ts';
import type {Column, ColumnKind, Table} from '../data/types.ts';

/**
 * A visual channel a chart exposes (x, y, color, size; parallel coordinates adds axes).
 * Charts declare their channels; the core decides which columns fit and why others do not.
 */
export interface ChannelDef {
  id: string;
  label: string;
  accepts: ColumnKind[];
  /** Quantitative columns with few distinct integers may serve as categories (e.g. "cylinders"). */
  allowLowCardinality?: boolean;
  /** Optional channels offer a "none" choice. */
  optional?: boolean;
  noneLabel?: string;
  /** Extra per-column rule; returns a reason when the column cannot be used. */
  check?: (col: Column) => string;
}

export interface ChannelChoice { id: string; label: string; reason: string }

const KIND_LABEL: Record<ColumnKind, string> = {quantitative: 'numeric', categorical: 'categorical'};

/** Why a column cannot be mapped to a channel ('' when it can). */
export function columnReason(def: ChannelDef, col: Column): string {
  const kindOk = def.accepts.includes(col.kind) || (def.allowLowCardinality && def.accepts.includes('categorical') && !!categoryView(col));
  if (!kindOk) return `${def.label} needs a ${def.accepts.map(k => KIND_LABEL[k]).join(' or ')} column`;
  return def.check?.(col) ?? '';
}

export function channelChoices(table: Table, def: ChannelDef): ChannelChoice[] {
  return table.columns.filter(c => c.id !== table.labelColumn).map(c => ({id: c.id, label: c.label, reason: columnReason(def, c)}));
}

/**
 * Keeps the requested column when it still fits (settings persist across datasets),
 * otherwise falls back to the first fitting candidate, then to any fitting column not in `avoid`.
 */
export function resolveChannel(table: Table, def: ChannelDef, requested: string | null | undefined, fallbacks: (string | null | undefined)[] = [], avoid: string[] = []): string | null {
  const fits = (id: string | null | undefined) => {
    if (!id) return false;
    const col = table.byId.get(id);
    return !!col && id !== table.labelColumn && !columnReason(def, col);
  };
  if (requested === null && def.optional) return null;
  if (fits(requested)) return requested!;
  for (const f of fallbacks) {
    if (f === null && def.optional) return null;
    if (fits(f)) return f!;
  }
  if (def.optional) return null;
  const pick = table.columns.find(c => fits(c.id) && !avoid.includes(c.id)) ?? table.columns.find(c => fits(c.id));
  return pick?.id ?? null;
}
