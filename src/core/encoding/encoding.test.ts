import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inferTable} from '../data/infer.ts';
import {channelChoices, resolveChannel, type ChannelDef} from './channels.ts';
import {categoryView} from './categories.ts';
import {categoricalColor, logReason, radiusScale, sizeReason, unitScale} from './scales.ts';
import {formatNumber} from './format.ts';
import type {CategoricalColumn, QuantitativeColumn} from '../data/types.ts';

const table = inferTable([
  {name: 'a', w: '1', h: '-2', cyl: '4', g: 'p'},
  {name: 'b', w: '10', h: '3', cyl: '6', g: 'q'},
  {name: 'c', w: '100', h: '5', cyl: '4', g: 'p'},
], {}, 'name');

const X: ChannelDef = {id: 'x', label: 'X', accepts: ['quantitative']};
const COLOR: ChannelDef = {id: 'color', label: 'Color', accepts: ['categorical'], allowLowCardinality: true, optional: true};

test('channel choices explain unusable columns and skip the label column', () => {
  const choices = channelChoices(table, X);
  assert.ok(!choices.some(c => c.id === 'name'));
  assert.equal(choices.find(c => c.id === 'g')!.reason, 'X needs a numeric column');
  assert.equal(choices.find(c => c.id === 'w')!.reason, '');
  assert.equal(channelChoices(table, COLOR).find(c => c.id === 'cyl')!.reason, '');
});

test('resolveChannel keeps valid requests, falls back, respects none', () => {
  assert.equal(resolveChannel(table, X, 'h'), 'h');
  assert.equal(resolveChannel(table, X, 'missing', ['g', 'w']), 'w');
  assert.equal(resolveChannel(table, X, undefined, [], ['w']), 'h');
  assert.equal(resolveChannel(table, COLOR, null), null);
  assert.equal(resolveChannel(table, COLOR, 'g'), 'g');
});

test('low-cardinality integers become numerically ordered categories', () => {
  const v = categoryView(table.byId.get('cyl')!)!;
  assert.deepEqual(v.categories, ['4', '6']);
  assert.deepEqual([...v.codes], [0, 1, 0]);
  assert.equal(categoryView(table.byId.get('w')!) === null, false); // 3 distinct integers still qualify
});

test('scales: log availability, nice unit scale, size rules', () => {
  const w = table.byId.get('w') as QuantitativeColumn, h = table.byId.get('h') as QuantitativeColumn;
  assert.equal(logReason(w), '');
  assert.match(logReason(h), /above zero/);
  const s = unitScale(w, 'log', 0);
  assert.equal(s(1), 0); assert.equal(s(100), 1); assert.ok(Math.abs(s(10) - 0.5) < 1e-9);
  assert.match(sizeReason(h), /non-negative/);
  const r = radiusScale(w, 10);
  assert.ok(Math.abs(r(100) - 10) < 1e-9);
  assert.ok(Math.abs(r(25) - 5) < 1e-9); // area-proportional
});

test('categorical colour repeats the palette when categories outnumber it', () => {
  const col = inferTable(Array.from({length: 30}, (_, i) => ({k: `c${i % 6}`}))).byId.get('k') as CategoricalColumn;
  const c = categoricalColor(col, ['#1', '#2', '#3', '#4']);
  assert.equal(c.entries.length, 6);
  assert.deepEqual(c.colorOfCode, ['#1', '#2', '#3', '#4', '#1', '#2']);
  assert.equal(c.entries.reduce((s, e) => s + e.count, 0), 30);
});

test('declared category order wins over frequency', () => {
  const col = inferTable([{l: 'high'}, {l: 'low'}, {l: 'low'}, {l: 'none'}, {l: 'x'}], {l: {order: ['none', 'low', 'moderate', 'high']}}).byId.get('l') as CategoricalColumn;
  assert.deepEqual(col.categories, ['none', 'low', 'high', 'x']);
  assert.deepEqual([...col.codes], [2, 1, 1, 0, 3]);
});

test('year-like integer columns format without separators', async () => {
  const {formatterFor} = await import('./format.ts');
  const t = inferTable([{y: '2012'}, {y: '2015'}, {n: '1500'}]);
  assert.equal(formatterFor(t.byId.get('y')!)(2014), '2014');
});

test('formatNumber', () => {
  assert.equal(formatNumber(0), '0');
  assert.equal(formatNumber(1234567), '1.2M');
  assert.equal(formatNumber(0.12345), '0.123');
});

test('legend multi-select toggles groups; all selected collapses to none', async () => {
  const {toggle, EMPTY, asHighlight} = await import('./selection.ts');
  const all = [0, 1, 2];
  let s = toggle(EMPTY, 0, all);
  s = toggle(s, 2, all);
  assert.deepEqual([...s].sort(), [0, 2]);
  assert.deepEqual([...toggle(s, 0, all)], [2]);
  assert.equal(toggle(s, 1, all).size, 0);
  assert.equal(asHighlight(EMPTY), null);
});
