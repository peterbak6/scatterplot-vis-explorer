/**
 * Hexagonal binning (pointy-top hexagons), O(n).
 * Coordinates are pixels in the zoomed content frame (base position × zoom scale, before translation),
 * so the grid stays fixed to the data while panning and keeps a constant on-screen size while zooming.
 */

export interface HexBin {
  /** Centre in the same frame as the input coordinates. */
  x: number;
  y: number;
  count: number;
  /** Row indices of the points in this bin. */
  members: number[];
}

const SQRT3 = Math.sqrt(3);

/**
 * Grid cell (column i, row j) whose centre is nearest to (x, y).
 * The nearest lattice point always lies in one of the two rows bracketing y, and within a row
 * it is found by rounding x, so comparing those two candidates is exact (Euclidean, in pixels).
 */
export function hexCell(x: number, y: number, radius: number): [number, number] {
  const dx = radius * SQRT3, dy = radius * 1.5;
  const j0 = Math.floor(y / dy), j1 = j0 + 1;
  const i0 = Math.round(x / dx - (j0 & 1) / 2), i1 = Math.round(x / dx - (j1 & 1) / 2);
  const ax = x - (i0 + (j0 & 1) / 2) * dx, ay = y - j0 * dy;
  const bx = x - (i1 + (j1 & 1) / 2) * dx, by = y - j1 * dy;
  return ax * ax + ay * ay <= bx * bx + by * by ? [i0, j0] : [i1, j1];
}

export function hexCenter(i: number, j: number, radius: number): [number, number] {
  return [(i + (j & 1) / 2) * radius * SQRT3, j * radius * 1.5];
}

/** Corner offsets of a pointy-top hexagon of the given radius. */
export function hexCorners(radius: number): [number, number][] {
  return Array.from({length: 6}, (_, k) => {
    const a = (Math.PI / 3) * k - Math.PI / 6;
    return [radius * Math.cos(a), radius * Math.sin(a)] as [number, number];
  });
}

const key = (i: number, j: number) => `${i},${j}`;

export interface HexGrid { bins: HexBin[]; radius: number; at(x: number, y: number): HexBin | undefined; maxCount: number }

/** Bins the points listed in `rows` (indices into xs/ys). */
export function hexbin(xs: ArrayLike<number>, ys: ArrayLike<number>, rows: ArrayLike<number>, radius: number): HexGrid {
  const map = new Map<string, HexBin>();
  for (let n = 0; n < rows.length; n++) {
    const r = rows[n];
    const [i, j] = hexCell(xs[r], ys[r], radius);
    const k = key(i, j);
    let bin = map.get(k);
    if (!bin) { const [x, y] = hexCenter(i, j, radius); bin = {x, y, count: 0, members: []}; map.set(k, bin); }
    bin.count++;
    bin.members.push(r);
  }
  const bins = [...map.values()];
  let maxCount = 0;
  for (const b of bins) if (b.count > maxCount) maxCount = b.count;
  return {bins, radius, maxCount, at: (x, y) => { const [i, j] = hexCell(x, y, radius); return map.get(key(i, j)); }};
}
