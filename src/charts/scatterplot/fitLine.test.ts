import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clipSegment, fitLabel} from './fitLine.ts';

test('fit label shows formula, coefficient and its square', () => {
  assert.equal(fitLabel({method: 'pearson', r: 0.84, n: 10, slope: 0.71, intercept: -12.3}, false, false), 'y = 0.71x − 12.3 · r = 0.84 · r² = 0.71');
  assert.equal(fitLabel({method: 'spearman', r: -0.5, n: 10, slope: 2, intercept: 1}, true, false), 'y = 2·log x + 1 · ρ = -0.50 · ρ² = 0.25');
});

test('clipSegment', () => {
  assert.deepEqual(clipSegment([-10, 5, 110, 5], 100, 10), [0, 5, 100, 5]);
  assert.deepEqual(clipSegment([0, -10, 0, 20], 100, 10), [0, 0, 0, 10]);
  assert.equal(clipSegment([0, 20, 100, 30], 100, 10), null);
});
