import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hexbin, hexCell, hexCenter, hexCorners} from './hexbin.ts';
import {dbscan, NOISE} from './dbscan.ts';

test('hexCell finds the nearest hexagon centre', () => {
  const r = 10;
  for (let t = 0; t < 2000; t++) {
    const x = Math.random() * 400 - 200, y = Math.random() * 400 - 200;
    const [i, j] = hexCell(x, y, r);
    const [cx, cy] = hexCenter(i, j, r);
    const d = Math.hypot(x - cx, y - cy);
    // Check that no neighbouring centre is closer.
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const [nx, ny] = hexCenter(i + di, j + dj, r);
      assert.ok(d <= Math.hypot(x - nx, y - ny) + 1e-9);
    }
    assert.ok(d <= r + 1e-9);
  }
  assert.equal(hexCorners(5).length, 6);
});

test('hexbin counts every row once and finds bins by position', () => {
  const xs = [0, 1, 2, 50, 51, 200], ys = [0, 1, 0, 50, 49, 200];
  const g = hexbin(xs, ys, [0, 1, 2, 3, 4, 5], 8);
  assert.equal(g.bins.reduce((s, b) => s + b.count, 0), 6);
  assert.equal(g.maxCount, 3);
  assert.equal(g.at(1, 0)!.count, 3);
  assert.equal(g.at(1000, 1000), undefined);
});

test('dbscan separates two blobs and labels outliers as noise', () => {
  const xs: number[] = [], ys: number[] = [];
  for (let i = 0; i < 30; i++) { xs.push(Math.cos(i) * 3); ys.push(Math.sin(i) * 3); }          // blob A at 0,0
  for (let i = 0; i < 20; i++) { xs.push(100 + Math.cos(i) * 3); ys.push(100 + Math.sin(i) * 3); } // blob B
  xs.push(50); ys.push(50);                                                                         // outlier
  const rows = xs.map((_, i) => i);
  const res = dbscan(xs, ys, rows, 5, 4);
  assert.equal(res.clusters.length, 2);
  assert.equal(res.clusters[0].size, 30); // largest first
  assert.equal(res.clusters[1].size, 20);
  assert.equal(res.labels[50], NOISE);
  assert.equal(res.noiseCount, 1);
  assert.ok(Math.abs(res.clusters[1].cx - 100) < 1);
});

test('dbscan matches a brute-force reference on random data', () => {
  const n = 600, xs = Array.from({length: n}, () => Math.random() * 100), ys = Array.from({length: n}, () => Math.random() * 100);
  const rows = xs.map((_, i) => i), eps = 4, minPts = 4;
  const res = dbscan(xs, ys, rows, eps, minPts);
  // Core points: every row with ≥ minPts neighbours (incl. itself) must be in a cluster, others with a core neighbour too.
  const nb = (i: number) => rows.filter(j => Math.hypot(xs[i] - xs[j], ys[i] - ys[j]) <= eps);
  for (const i of rows) {
    const ns = nb(i);
    if (ns.length >= minPts) {
      assert.ok(res.labels[i] >= 0, `core ${i} clustered`);
      for (const j of ns) if (nb(j).length >= minPts) assert.equal(res.labels[j], res.labels[i], 'core neighbours share a cluster');
    } else if (!ns.some(j => nb(j).length >= minPts)) {
      assert.equal(res.labels[i], NOISE);
    }
  }
});

test('rows outside the subset are left unclustered', () => {
  const res = dbscan([0, 0.1, 0.2, 9], [0, 0, 0, 9], [0, 1, 2], 1, 2, 4);
  assert.equal(res.labels[3], -2);
});
