/**
 * DBSCAN density clustering with a uniform-grid neighbour index.
 * Neighbour queries look at the 3×3 surrounding cells of size eps, so the cost is roughly
 * O(n · neighbours) instead of the O(n²) of a naive scan.
 * `minPts` counts the point itself (scikit-learn convention).
 */

export const NOISE = -1;

export interface Cluster { id: number; size: number; cx: number; cy: number; members: number[] }

export interface DbscanResult {
  /** Cluster id per input position (index into `rows`'s value space), NOISE (-1) for noise, -2 for rows not clustered. */
  labels: Int32Array;
  clusters: Cluster[];
  noiseCount: number;
}

export function dbscan(xs: ArrayLike<number>, ys: ArrayLike<number>, rows: ArrayLike<number>, eps: number, minPts: number, rowCount = xs.length): DbscanResult {
  const labels = new Int32Array(rowCount).fill(-2);
  const n = rows.length;
  if (!(eps > 0) || n === 0) return {labels, clusters: [], noiseCount: 0};
  const eps2 = eps * eps;

  // Grid index: cell → rows.
  const grid = new Map<number, number[]>();
  const cellKey = (cx: number, cy: number) => cx * 73856093 ^ cy * 19349663; // hashing ints; collisions are only extra candidates
  const cellOf = (v: number) => Math.floor(v / eps);
  for (let k = 0; k < n; k++) {
    const r = rows[k];
    const key = cellKey(cellOf(xs[r]), cellOf(ys[r]));
    const list = grid.get(key);
    if (list) list.push(r); else grid.set(key, [r]);
  }
  const neighbours = (r: number, out: number[]) => {
    out.length = 0;
    const x = xs[r], y = ys[r], cx = cellOf(x), cy = cellOf(y);
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
      const list = grid.get(cellKey(gx, gy));
      if (!list) continue;
      for (const q of list) { const dx = xs[q] - x, dy = ys[q] - y; if (dx * dx + dy * dy <= eps2) out.push(q); }
    }
    // Hash collisions can list a row twice across cells; dedupe cheaply only when needed.
    if (out.length > 1) { const s = new Set(out); if (s.size !== out.length) { out.length = 0; out.push(...s); } }
    return out;
  };

  const UNVISITED = -3;
  for (let k = 0; k < n; k++) labels[rows[k]] = UNVISITED;
  const clusters: Cluster[] = [];
  const buf: number[] = [], buf2: number[] = [];
  for (let k = 0; k < n; k++) {
    const p = rows[k];
    if (labels[p] !== UNVISITED) continue;
    neighbours(p, buf);
    if (buf.length < minPts) { labels[p] = NOISE; continue; }
    const id = clusters.length;
    const members: number[] = [p];
    labels[p] = id;
    const queue = buf.slice();
    for (let qi = 0; qi < queue.length; qi++) {
      const q = queue[qi];
      if (labels[q] === NOISE) { labels[q] = id; members.push(q); continue; } // border point
      if (labels[q] !== UNVISITED) continue;
      labels[q] = id;
      members.push(q);
      neighbours(q, buf2);
      if (buf2.length >= minPts) for (const m of buf2) if (labels[m] === UNVISITED || labels[m] === NOISE) queue.push(m);
    }
    let sx = 0, sy = 0;
    for (const m of members) { sx += xs[m]; sy += ys[m]; }
    clusters.push({id, size: members.length, cx: sx / members.length, cy: sy / members.length, members});
  }
  // Largest cluster first: stable colours and legend order.
  const order = clusters.map((c, i) => [c.size, i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  const remap = new Int32Array(clusters.length);
  order.forEach((old, i) => (remap[old] = i));
  for (let k = 0; k < n; k++) { const r = rows[k]; if (labels[r] >= 0) labels[r] = remap[labels[r]]; }
  const sorted = order.map((old, i) => ({...clusters[old], id: i}));
  let noiseCount = 0;
  for (let k = 0; k < n; k++) if (labels[rows[k]] === NOISE) noiseCount++;
  return {labels, clusters: sorted, noiseCount};
}
