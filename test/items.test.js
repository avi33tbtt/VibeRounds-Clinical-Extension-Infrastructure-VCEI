import test from 'node:test';
import assert from 'node:assert';
import { makeItem, upsert, statusText } from '../app/items.js';
import { keyFor } from '../app/keys.js';

const htn = { title: 'Hypertension' };
test('a map entry becomes one record with its status', () => {
  const item = makeItem({ name: 'BP Control Rate', reason: 'At goal' }, 'cohort', htn);
  assert.deepStrictEqual([item.status, item.runsAs, item.requires], ['ready', ['control'], 'htn']);
  assert.match(statusText(item), /requires htn/);
  assert.equal(upsert(upsert([], item), item).length, 1);
});
test('an unmatched entry is a request', () => assert.match(statusText(makeItem({ name: 'Genomic clustering' }, 'case', htn)), /request only/));
test('keys stay short and different', () => {
  const a = keyFor('Hypertension (essential/primary)', 'Follow up form A'), b = keyFor('Hypertension (essential/primary)', 'Follow up form B');
  assert.notEqual(a, b);
  for (const k of [a, b]) assert.match(k, /^vcei-[a-z0-9-]{1,26}$/);
});
