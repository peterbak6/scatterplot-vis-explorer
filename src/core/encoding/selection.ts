/** Legend selection: a set of group codes. Empty means nothing is highlighted (all shown normally). */
export type Selection = ReadonlySet<number>;

export const EMPTY: Selection = new Set();

/** Adds or removes one group; selecting every group is the same as selecting none. */
export function toggle(sel: Selection, code: number, allCodes: number[]): Selection {
  const next = new Set(sel);
  if (next.has(code)) next.delete(code); else next.add(code);
  return next.size === 0 || allCodes.every(c => next.has(c)) ? EMPTY : next;
}

/** Highlight set for renderers, or null when nothing is selected. */
export const asHighlight = (sel: Selection): Set<number> | null => (sel.size ? new Set(sel) : null);
