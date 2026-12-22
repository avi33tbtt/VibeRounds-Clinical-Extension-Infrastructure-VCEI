import test from 'node:test';
import assert from 'node:assert';
import { importFiles } from '../app/import.js';
import { summarise, promptFor, sendSummary, reviewKey, needsReview } from '../app/summary.js';
import { profile } from '../app/profile.js';
import { fixtures } from './helpers.js';

const load = async () => (await importFiles(fixtures())).resources;
async function sentBody(text) {
  let body;
  await sendSummary({ key: 'k', model: 'm' }, text, async (url, init) => { body = init.body; return { ok: true, json: async () => ({ choices: [{ message: { content: '{"notes":[]}' } }] }) }; });
  return body;
}

test('the request holds no patient records', async () => {
  const resources = await load();
  const body = await sentBody(promptFor(summarise(resources)));
  for (const secret of [/\bp[123]\b/, /Patient\//, /urn:uuid/, /19[678]0-/, /20\d\d-\d\d-\d\d/, /9\.4|8\.1/, /Never smoker/, /sugar after food/, /GLU-F/, /birthDate|subject|resourceType/, /metformin/])
    assert.doesNotMatch(body, secret);
  assert.match(body, /4548-4/);
});
test('small counts are hidden', async () => {
  const many = Array.from({ length: 6 }, (_, i) => ({ resourceType: 'Observation', subject: { reference: `Patient/x${i}` }, code: { coding: [{ system: 'http://loinc.org', code: '4548-4' }] }, valueQuantity: { value: 7, unit: i ? '%' : 'John Smith' } }));
  const s = summarise(many);
  assert.deepStrictEqual([s.patients, s.rows[0].records, s.rows[0].patients, s.rows[0].units], [6, 6, 6, { other: '<5', '%': 5 }]);
  assert.ok(summarise(await load()).rows.every(r => r.records === '<5' && r.patients === '<5'));
});
test('local codes and free text are sent only when ticked', async () => {
  const resources = await load();
  const local = profile(resources).rows.find(r => r.code === 'GLU-F');
  assert.ok(needsReview(local));
  const text = promptFor(summarise(resources, new Set([reviewKey(local)])));
  assert.match(text, /GLU-F/);
  assert.doesNotMatch(text, /sugar after food/);
});
