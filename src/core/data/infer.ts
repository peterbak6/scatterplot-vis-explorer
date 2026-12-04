import type {CategoricalColumn, Column, ColumnMeta, QuantitativeColumn, Table} from './types.ts';

export type RawValue = string | number | boolean | null | undefined;
export type RawRecord = Record<string, RawValue>;

// 'none' is deliberately absent: it is a real level in many ordinal columns (alcohol: none, low, ...).
const MISSING = new Set(['', 'na', 'n/a', 'nan', 'null', '-', '?']);

function isMissing(v: RawValue): boolean {
  if (v == null) return true;
  if (typeof v === 'number') return !Number.isFinite(v);
  if (typeof v === 'boolean') return false;
  return MISSING.has(v.trim().toLowerCase());
}

function toNumber(v: RawValue): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return NaN;
  if (v == null) return NaN;
  const s = v.trim().replace(/,(?=\d{3}\b)/g, '');
  if (s === '' || !/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return NaN;
  return +s;
}

function prettify(id: string): string {
  const s = id.replace(/[_\-.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Share of non-missing values that must parse as numbers for a column to be quantitative.
 * Strict on purpose: a column of codes with a few numeric-looking entries stays categorical.
 */
const NUMERIC_SHARE = 0.98;

export function quantitativeColumn(id: string, values: Float64Array, meta: ColumnMeta = {}): QuantitativeColumn {
  let min = Infinity, max = -Infinity, minPositive = Infinity, missing = 0, integer = true;
  const seen = new Set<number>();
  for (const v of values) {
    if (Number.isNaN(v)) { missing++; continue; }
    if (v < min) min = v;
    if (v > max) max = v;
    if (v > 0 && v < minPositive) minPositive = v;
    if (integer && !Number.isInteger(v)) integer = false;
    if (seen.size <= 1000) seen.add(v);
  }
  if (min > max) { min = 0; max = 0; }
  return {
    kind: 'quantitative', id, label: meta.label ?? prettify(id), unit: meta.unit, description: meta.description,
    values, extent: [min, max], minPositive: Number.isFinite(minPositive) ? minPositive : NaN,
    missing, distinct: seen.size, integer,
  };
}

export function categoricalColumn(id: string, raw: ArrayLike<RawValue>, meta: ColumnMeta = {}): CategoricalColumn {
  const n = raw.length;
  const tally = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const v = raw[i];
    if (isMissing(v)) continue;
    const k = String(v).trim();
    tally.set(k, (tally.get(k) ?? 0) + 1);
  }
  const rank = new Map((meta.order ?? []).map((k, i) => [k, i]));
  const ordered = [...tally.entries()].sort((a, b) => (rank.get(a[0]) ?? Infinity) - (rank.get(b[0]) ?? Infinity) || b[1] - a[1] || a[0].localeCompare(b[0], 'en', {numeric: true}));
  const index = new Map(ordered.map(([k], i) => [k, i]));
  const codes = new Int32Array(n);
  let missing = 0;
  for (let i = 0; i < n; i++) {
    const v = raw[i];
    if (isMissing(v)) { codes[i] = -1; missing++; continue; }
    codes[i] = index.get(String(v).trim())!;
  }
  return {
    kind: 'categorical', id, label: meta.label ?? prettify(id), unit: meta.unit, description: meta.description,
    codes, categories: ordered.map(([k]) => k), counts: ordered.map(([, c]) => c), missing,
  };
}

/** Builds a columnar table from row records, inferring each column's kind unless metadata states it. */
export function inferTable(records: RawRecord[], meta: Record<string, ColumnMeta> = {}, labelColumn?: string): Table {
  const rowCount = records.length;
  const ids: string[] = [];
  const seenIds = new Set<string>();
  for (const r of records.slice(0, 1000)) for (const k of Object.keys(r)) if (!seenIds.has(k)) { seenIds.add(k); ids.push(k); }

  const columns: Column[] = [];
  for (const id of ids) {
    const m = meta[id] ?? {};
    if (m.hidden && id !== labelColumn) continue;
    const raw = records.map(r => r[id]);
    let kind = m.kind;
    if (!kind) {
      let present = 0, numeric = 0;
      for (const v of raw) { if (isMissing(v)) continue; present++; if (!Number.isNaN(toNumber(v))) numeric++; }
      kind = present > 0 && numeric / present >= NUMERIC_SHARE ? 'quantitative' : 'categorical';
    }
    if (kind === 'quantitative') {
      const values = new Float64Array(rowCount);
      for (let i = 0; i < rowCount; i++) values[i] = isMissing(raw[i]) ? NaN : toNumber(raw[i]);
      columns.push(quantitativeColumn(id, values, m));
    } else {
      columns.push(categoricalColumn(id, raw, m));
    }
  }
  return {rowCount, columns, byId: new Map(columns.map(c => [c.id, c])), labelColumn: labelColumn && seenIds.has(labelColumn) ? labelColumn : undefined};
}

/** Formats one cell for display (tooltips, tables). */
export function cellText(col: Column, row: number, format: (v: number) => string): string {
  if (col.kind === 'categorical') { const c = col.codes[row]; return c < 0 ? '—' : col.categories[c]; }
  const v = col.values[row];
  return Number.isNaN(v) ? '—' : `${format(v)}${col.unit ? ` ${col.unit}` : ''}`;
}
