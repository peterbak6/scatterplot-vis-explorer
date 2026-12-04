import type {Table} from './types.ts';

/** Rows grouped by identity: rows that describe the same item (same id value). */
export interface IdIndex {
  /** Item number per row; -1 when the row has no id. */
  itemOfRow: Int32Array;
  /** Rows per item. */
  rowsOfItem: number[][];
  label: string;
}

/** Builds the identity index from the table's id column, or null when the dataset has none. */
export function idIndex(table: Table): IdIndex | null {
  const col = table.idColumn ? table.byId.get(table.idColumn) : undefined;
  if (!col) return null;
  const itemOfRow = new Int32Array(table.rowCount).fill(-1);
  const rowsOfItem: number[][] = [];
  if (col.kind === 'categorical') {
    for (let i = 0; i < col.categories.length; i++) rowsOfItem.push([]);
    for (let r = 0; r < table.rowCount; r++) { const c = col.codes[r]; if (c >= 0) { itemOfRow[r] = c; rowsOfItem[c].push(r); } }
  } else {
    const items = new Map<number, number>();
    for (let r = 0; r < table.rowCount; r++) {
      const v = col.values[r];
      if (Number.isNaN(v)) continue;
      let k = items.get(v);
      if (k == null) { k = rowsOfItem.length; items.set(v, k); rowsOfItem.push([]); }
      itemOfRow[r] = k; rowsOfItem[k].push(r);
    }
  }
  return {itemOfRow, rowsOfItem, label: col.label};
}

/** Other rows describing the same item as `row`. */
export function sameItem(index: IdIndex | null, row: number): number[] {
  if (!index) return [];
  const item = index.itemOfRow[row];
  return item < 0 ? [] : index.rowsOfItem[item].filter(r => r !== row);
}
