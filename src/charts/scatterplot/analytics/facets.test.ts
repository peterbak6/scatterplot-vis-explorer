import {test} from 'node:test';
import assert from 'node:assert/strict';
import {facetLayout, facetRows, mergeClusters} from './facets.ts';
import {dbscan} from './dbscan.ts';

test('facetRows keeps order, drops empty categories, keeps missing as its own panel', () => {
  const f = facetRows(Uint32Array.from([3, 0, 1, 2, 4]), Int32Array.from([0, 2, 0, -1, 2]), ['a', 'b', 'c']);
  assert.deepEqual(f.map(x => x.title), ['a', 'c', 'Missing']);
  assert.deepEqual([...f[0].rows], [0, 2]);
  assert.deepEqual([...f[1].rows], [1, 4]);
  assert.deepEqual([...f[2].rows], [3]);
});

test('facetLayout: equal panels inside the width; single panel is the plain chart', () => {
  const one = facetLayout(1, 1000, 600);
  assert.equal(one.panels.length, 1); assert.equal(one.height, 600); assert.equal(one.titled, false);
  const L = facetLayout(7, 1000, 600);
  assert.equal(L.panels.length, 7);
  assert.equal(L.cols * L.rows >= 7, true);
  for (const p of L.panels) { assert.equal(p.width, L.plotWidth); assert.ok(p.left + p.width <= 1000); assert.ok(p.top + p.height <= L.height); }
  assert.equal(new Set(L.panels.map(p => p.top)).size, L.rows);
});

test('mergeClusters numbers clusters across panels, largest first', () => {
  const xs = [0, 0.5, 1, 0, 0.5, 1, 1.5, 9], ys = [0, 0, 0, 0, 0, 0, 0, 9];
  const a = dbscan(xs, ys, [0, 1, 2], 1, 2, 8), b = dbscan(xs, ys, [3, 4, 5, 6, 7], 1, 2, 8);
  const m = mergeClusters([a, b], 8);
  assert.equal(m.clusters.length, 2);
  assert.equal(m.clusters[0].size, 4); assert.equal(m.clusters[0].panel, 1);
  assert.equal(m.labels[3], 0); assert.equal(m.labels[0], 1); assert.equal(m.labels[7], -1);
  assert.equal(m.noiseCount, 1);
});
