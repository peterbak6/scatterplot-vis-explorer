import {test} from 'node:test';
import assert from 'node:assert/strict';
import {correlate, ranks} from './correlation.ts';

const all = (n: number) => Array.from({length: n}, (_, i) => i);
const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('pearson: exact line, known value, fit', () => {
  const x = [1, 2, 3, 4, 5], y = [2, 4, 6, 8, 10];
  const f = correlate('pearson', x, y, all(5))!;
  close(f.r, 1); close(f.slope, 2); close(f.intercept, 0); assert.equal(f.n, 5);
  // Reference value computed by hand: x = 1..5, y = [2, 1, 4, 3, 5] → r = 0.8
  close(correlate('pearson', x, [2, 1, 4, 3, 5], all(5))!.r, 0.8);
});

test('spearman: monotonic curve is 1, ties get average ranks', () => {
  const x = [1, 2, 3, 4, 5, 6], y = x.map(v => Math.exp(v));
  assert.ok(correlate('pearson', x, y, all(6))!.r < 0.95);
  close(correlate('spearman', x, y, all(6))!.r, 1);
  assert.deepEqual([...ranks(Float64Array.from([10, 20, 20, 30]))], [1, 2.5, 2.5, 4]);
});

test('skips non-finite pairs, respects the row subset, refuses degenerate input', () => {
  const x = [1, 2, NaN, 4, 5, 100], y = [1, 2, 3, 4, 5, -100];
  const f = correlate('pearson', x, y, [0, 1, 2, 3, 4])!;
  assert.equal(f.n, 4); close(f.r, 1);
  assert.equal(correlate('pearson', [1, 1, 1], [1, 2, 3], all(3)), null);
  assert.equal(correlate('spearman', [1, 2], [1, 2], all(2)), null);
});
