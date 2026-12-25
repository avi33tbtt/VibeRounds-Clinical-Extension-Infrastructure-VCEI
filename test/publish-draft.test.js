import test from 'node:test';
import assert from 'node:assert';
import { publishDraft, publishCodes } from '../app/draft.js';
import { keyOf } from '../app/terminology.js';

const store = new Map();
globalThis.sessionStorage = new Proxy({
  getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k)
}, { ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
const put = (k, v) => sessionStorage.setItem(`vcei.${k}`, JSON.stringify(v));

const github = calls => async (url, init) => {
  const path = url.split('/repos/o/r')[1], body = init.body && JSON.parse(init.body);
  calls.push({ path, body });
  const reply = path.startsWith('/git/ref/') ? { object: { sha: 'h' } } : path === '/git/commits/h' ? { tree: { sha: 't' } }
    : path.startsWith('/contents/') ? { content: Buffer.from('{"files":[]}').toString('base64') } : { sha: 'n', number: 7, html_url: 'u' };
  return { ok: true, json: async () => reply };
};
const setUp = () => {
  store.clear();
  put('context', { confirmed: true, title: 'Hypertension', codes: [{ system: 'http://snomed.info/sct', code: '38341003' }] });
  put('codes', Object.fromEntries(publishCodes().map(c => [keyOf(c), { status: 'verified' }])));
  put('items', [{ id: 'vcei-htn-bp', scope: 'cohort', title: 'BP control', disease: 'Hypertension', runsAs: ['control'], requires: 'htn', status: 'ready', picked: true },
    { id: 'vcei-htn-later', scope: 'case', title: 'Not ticked', disease: 'Hypertension', runsAs: ['care-gaps'], status: 'ready' }]);
};
const written = calls => calls.find(c => c.path === '/git/trees').body.tree.map(e => e.path);
const publish = calls => publishDraft({ token: 'tok', repo: 'o/r' }, github(calls));

test('without a form, only the ticked analytics are published', async () => {
  setUp();
  const calls = [], made = await publish(calls);
  assert.equal(made.manifest, undefined);
  assert.deepStrictEqual(written(calls), ['fhir/analytics/cohort-vcei-htn-bp.json', 'fhir/manifest.json', 'catalog.json']);
});
test('with a form, the ticked analytics go in the same pull request', async () => {
  setUp();
  put('questionnaire', { resourceType: 'Questionnaire', status: 'draft', title: 'BP', item: [{ linkId: 'q1', text: 'Smoker', type: 'boolean' }] });
  const calls = [], made = await publish(calls), paths = written(calls);
  assert.ok(paths.includes(`fhir/forms/${made.manifest.id}/questionnaire.json`));
  assert.ok(paths.includes('fhir/analytics/cohort-vcei-htn-bp.json'));
  assert.ok(!paths.some(p => p.includes('later')));
  assert.equal(calls.filter(c => c.path === '/pulls').length, 1);
});
test('nothing to publish, or an unverified code: no request', async () => {
  setUp();
  const calls = [];
  put('codes', {});
  await assert.rejects(publish(calls), /Verify every code/);
  put('items', []);
  await assert.rejects(publish(calls), /Draft a form or tick/);
  assert.equal(calls.length, 0);
});
