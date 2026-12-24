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

test('two forms for one disease get two packages and two analytics keys', async () => {
  const { fromContext } = await import('../app/export-case.js');
  const { buildPackage } = await import('../app/package-build.js');
  const { EXAMPLES } = await import('../app/examples.js');
  const context = { title: 'Hypertension', codes: [{ system: 'http://snomed.info/sct', code: '38341003' }] };
  const make = async name => { const options = fromContext(context, name); return (await buildPackage({ id: options.key, questionnaire: EXAMPLES['Hypertension (demo)'], options })).manifest; };
  const [a, b] = [await make('Clinic visit'), await make('Home readings')];
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.links.case.pathway, b.links.case.pathway);
  assert.notEqual(a.links.cohort.module, b.links.cohort.module);
});

test('records are grouped, edited and removed by id and scope', async () => {
  const { change, remove, byDisease } = await import('../app/items.js');
  const a = { id: 'x', scope: 'case', disease: 'Hypertension', title: 'a' }, b = { ...a, scope: 'cohort' }, c = { id: 'y', scope: 'case', disease: 'Asthma' };
  assert.deepStrictEqual(byDisease([a, b, c]).map(([d, l]) => [d, l.length]), [['Asthma', 1], ['Hypertension', 2]]);
  assert.deepStrictEqual(change([a, b], a, { title: 'z' }).map(x => x.title), ['z', 'a']);
  assert.deepStrictEqual(remove([a, b], b), [a]);
});
