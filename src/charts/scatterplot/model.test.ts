import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inferTable} from '../../core/data/infer.ts';
import {buildModel, basePositions, rowFills} from './model.ts';
import {DEFAULT_SETTINGS, resolve} from './spec.ts';

const table = inferTable([
  {a: '1', b: '10', g: 'u', s: '4'},
  {a: '2', b: '', g: 'v', s: '1'},
  {a: '0', b: '30', g: 'u', s: '9'},
  {a: '4', b: '40', g: '', s: '0'},
]);

test('resolve picks defaults, auto colour, and keeps choices across tables', () => {
  const r = resolve(table, DEFAULT_SETTINGS);
  assert.equal(r.e.x, 'a'); assert.equal(r.e.y, 'b'); assert.equal(r.e.color, 'g'); assert.equal(r.e.size, null);
  const r2 = resolve(table, {...DEFAULT_SETTINGS, x: 'b', y: 'a', color: null, size: 's'});
  assert.equal(r2.e.x, 'b'); assert.equal(r2.e.color, null); assert.equal(r2.e.size, 's');
  const other = inferTable([{p: '1', q: '2'}]);
  const r3 = resolve(other, {...DEFAULT_SETTINGS, x: 'a', y: 'b'});
  assert.equal(r3.e.x, 'p'); assert.equal(r3.e.y, 'q');
});

test('resolve disables log for non-positive columns and explains mode conflicts', () => {
  const r = resolve(table, {...DEFAULT_SETTINGS, xScale: 'log', yScale: 'log'});
  assert.equal(r.e.xScale, 'linear'); assert.ok(r.why.get('xScale:log'));
  assert.equal(r.e.yScale, 'log');
  const h = resolve(table, {...DEFAULT_SETTINGS, display: 'heatmap'});
  assert.equal(h.e.colorSource, 'density'); assert.ok(h.why.get('color:')); assert.ok(h.why.get('size:'));
  const c = resolve(table, {...DEFAULT_SETTINGS, display: 'clusters'});
  assert.ok(c.why.get('palette:')); assert.ok(!c.why.get('size:'));
  assert.equal(c.e.colorSource, 'cluster');
});

test('model drops unplaceable rows with reasons and maps to unit space', () => {
  const m = buildModel(table, resolve(table, {...DEFAULT_SETTINGS, yScale: 'log'}))!;
  assert.equal(m.dropped.missing, 1);
  assert.equal(m.rows.length, 3);
  for (const i of m.rows) { assert.ok(m.ux[i] >= 0 && m.ux[i] <= 1); assert.ok(m.uy[i] >= 0 && m.uy[i] <= 1); }
  const {bx, by} = basePositions(m, 100, 50);
  assert.ok(Math.abs(bx[0] - m.ux[0] * 100) < 1e-4); assert.ok(Math.abs(by[0] - (1 - m.uy[0]) * 50) < 1e-4);
  const fills = rowFills(m, 'column', null, [], '#ccc');
  assert.equal(fills[0], fills[2]); assert.notEqual(fills[0], fills[1]);
});

test('size draws large marks first', () => {
  const m = buildModel(table, resolve(table, {...DEFAULT_SETTINGS, size: 's'}))!;
  const r = [...m.rows].map(i => m.radius[i]);
  assert.deepEqual(r, [...r].sort((a, b) => b - a));
});

test('facet accepts categories up to MAX_FACETS and explains larger ones', async () => {
  const {channelChoices} = await import('../../core/encoding/channels.ts');
  const {CHANNELS, MAX_FACETS} = await import('./spec.ts');
  const t = inferTable(Array.from({length: 200}, (_, i) => ({x: String(i), y: String(i), few: `g${i % 4}`, many: `m${i % (MAX_FACETS + 1)}`})));
  const ch = channelChoices(t, CHANNELS.facet);
  assert.equal(ch.find(c => c.id === 'few')!.reason, '');
  assert.match(ch.find(c => c.id === 'many')!.reason, /needs ≤ 64 groups/);
  assert.equal(resolve(t, DEFAULT_SETTINGS).e.facet, null); // optional, never automatic
  assert.equal(resolve(t, {...DEFAULT_SETTINGS, facet: 'few'}).e.facet, 'few');
});
