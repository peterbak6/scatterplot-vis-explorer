import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inferTable, cellText} from './infer.ts';
import {parseRecords} from './load.ts';

test('infers quantitative and categorical columns; missing is not zero', () => {
  const t = inferTable([
    {a: '1', b: 'x', c: '3.5'},
    {a: '2', b: 'y', c: ''},
    {a: 'NA', b: 'x', c: '-1'},
  ]);
  const a = t.byId.get('a')!, b = t.byId.get('b')!, c = t.byId.get('c')!;
  assert.equal(a.kind, 'quantitative');
  assert.equal(b.kind, 'categorical');
  assert.equal(c.kind, 'quantitative');
  if (a.kind !== 'quantitative' || c.kind !== 'quantitative' || b.kind !== 'categorical') return;
  assert.ok(Number.isNaN(a.values[2]));
  assert.equal(a.missing, 1);
  assert.deepEqual(c.extent, [-1, 3.5]);
  assert.equal(c.minPositive, 3.5);
  assert.deepEqual(b.categories, ['x', 'y']);
  assert.deepEqual([...b.codes], [0, 1, 0]);
});

test('metadata overrides kind, label and hides columns', () => {
  const t = inferTable([{id: '7', zip: '84105', v: '2'}], {zip: {kind: 'categorical'}, id: {hidden: true}, v: {label: 'Value', unit: 'kg'}}, 'id');
  assert.equal(t.byId.get('zip')!.kind, 'categorical');
  assert.equal(t.byId.get('v')!.label, 'Value');
  assert.equal(t.idColumn, 'id');
  assert.equal(cellText(t.byId.get('v')!, 0, String), '2 kg');
});

test('mostly-text columns stay categorical', () => {
  const rows = Array.from({length: 50}, (_, i) => ({code: i < 5 ? `A${i}` : String(i)}));
  assert.equal(inferTable(rows).byId.get('code')!.kind, 'categorical');
});

test('parses csv and json', () => {
  assert.equal(parseRecords('a,b\n1,2\n3,4').length, 2);
  assert.equal(parseRecords('[{"a":1}]', 'json')[0].a, 1);
  assert.equal(parseRecords('{"rows":[{"a":1},{"a":2}]}', 'json').length, 2);
});

test('identity index links rows of the same item', async () => {
  const {idIndex, sameItem} = await import('./identity.ts');
  const t = inferTable([{n: 'MIT', y: '2014'}, {n: 'ETH', y: '2014'}, {n: 'MIT', y: '2015'}, {n: '', y: '2015'}], {n: {hidden: true}}, 'n');
  const ix = idIndex(t)!;
  assert.deepEqual(sameItem(ix, 0), [2]);
  assert.deepEqual(sameItem(ix, 1), []);
  assert.deepEqual(sameItem(ix, 3), []);
  assert.equal(idIndex(inferTable([{a: '1'}])), null);
});
