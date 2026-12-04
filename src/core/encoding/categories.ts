import type {CategoricalColumn, Column} from '../data/types.ts';
import {categoricalColumn} from '../data/infer.ts';

/** Most distinct integers a numeric column may have to be offered as categories. */
export const LOW_CARDINALITY = 12;

const cache = new WeakMap<Column, CategoricalColumn | null>();

/** A categorical view of a column: itself if categorical, a derived one for low-cardinality integers, else null. */
export function categoryView(col: Column): CategoricalColumn | null {
  if (col.kind === 'categorical') return col;
  if (cache.has(col)) return cache.get(col)!;
  let view: CategoricalColumn | null = null;
  if (col.integer && col.distinct <= LOW_CARDINALITY) {
    const raw = Array.from(col.values, v => (Number.isNaN(v) ? null : String(v)));
    view = categoricalColumn(col.id, raw, {label: col.label, unit: col.unit});
    // Numeric categories read better in numeric order than by frequency.
    const order = view.categories.map((c, i) => [c, i] as const).sort((a, b) => +a[0] - +b[0]);
    const remap = new Int32Array(order.length);
    order.forEach(([, old], i) => (remap[old] = i));
    view = {...view, categories: order.map(([c]) => c), counts: order.map(([, old]) => view!.counts[old]), codes: view.codes.map(c => (c < 0 ? -1 : remap[c]))};
  }
  cache.set(col, view);
  return view;
}
