import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { openPullRequest } from '../app/github-pr.js';
import { buildPackage } from '../app/package-build.js';
import { DM2_RULES } from '../app/dm2-rules.js';

const q = JSON.parse(readFileSync('packages/dm2-monitoring/questionnaire.json'));
const stub = calls => async (url, init) => {
  const path = url.split('/repos/o/r')[1], body = init.body && JSON.parse(init.body);
  calls.push({ method: init.method, path, body });
  const main = { files: [{ path: 'fhir/case/a.json' }, { path: 'fhir/forms/x/old.json' }] };
  const reply = path.startsWith('/git/ref/') ? { object: { sha: 'h' } } : path === '/git/commits/h' ? { tree: { sha: 't' } }
    : path.startsWith('/contents/') ? { content: Buffer.from(JSON.stringify(main)).toString('base64') } : { sha: 'n', number: 7, html_url: 'u' };
  return { ok: true, json: async () => reply };
};

test('publishing creates a branch and a pull request and never writes to main', async () => {
  const calls = [], pkg = await buildPackage({ id: 'x', questionnaire: q, rules: DM2_RULES });
  const pr = await openPullRequest({ token: 'tok', repo: 'o/r', ...pkg }, stub(calls));
  assert.equal(pr.number, 7);
  assert.ok(calls.every(c => ['GET', 'POST'].includes(c.method)));
  const ref = calls.find(c => c.path === '/git/refs');
  assert.match(ref.body.ref, /^refs\/heads\/vcei\/x-\d+$/);
  const tree = calls.find(c => c.path === '/git/trees').body.tree;
  assert.equal(tree.find(e => e.path === 'fhir/forms/x/old.json').sha, null);
  assert.deepStrictEqual(tree.filter(e => e.content).map(e => e.path), ['fhir/forms/x/questionnaire.json', 'fhir/forms/x/rules.json', 'fhir/forms/x/manifest.json', 'fhir/manifest.json', 'catalog.json']);
  assert.equal(calls.at(-1).body.base, 'main');
});
test('no token, no request', async () => {
  const calls = [];
  await assert.rejects(openPullRequest({ token: '', repo: 'o/r', manifest: { id: 'x' }, files: [] }, stub(calls)), /token/);
  assert.equal(calls.length, 0);
});
test('connected analytics are published where the apps install them', async () => {
  const calls = [], options = { key: 'vcei-dm2', title: 'Type 2 diabetes', snomed: '44054006', icd10: 'E11' };
  const pkg = await buildPackage({ id: 'x', questionnaire: q, rules: DM2_RULES, options });
  await openPullRequest({ token: 'tok', repo: 'o/r', ...pkg }, stub(calls));
  const tree = calls.find(c => c.path === '/git/trees').body.tree;
  for (const p of ['fhir/case/pathways/vcei-dm2.json', 'fhir/case/profiles/vcei-dm2.json', 'fhir/cohort/modules/vcei-dm2.json', 'fhir/cohort/modules/rules/vcei-dm2.rules.json']) assert.ok(tree.some(e => e.path === p && e.content), p);
  const main = JSON.parse(tree.find(e => e.path === 'fhir/manifest.json').content);
  assert.equal(main.files.find(f => f.path.endsWith('modules/vcei-dm2.json')).role, 'disease-module');
  assert.ok(JSON.parse(tree.find(e => e.path === 'fhir/forms/x/manifest.json').content).links.cohort);
  assert.equal(calls.at(-1).body.base, 'main');
  const own = await buildPackage({ id: 'x', questionnaire: q, options: { ...options, key: 'asthma' } });
  await assert.rejects(openPullRequest({ token: 'tok', repo: 'o/r', ...own }, stub([])), /vcei-/);
});
test('analytics publish with no form, listed in the manifest and the catalog; requests never do', async () => {
  const { publishable } = await import('../app/publish-analytics.js');
  const items = [{ id: 'vcei-htn-bp', scope: 'cohort', title: 'BP control', intent: '', disease: 'Hypertension', runsAs: ['control'], requires: 'htn', status: 'ready', picked: true },
    { id: 'vcei-htn-x', scope: 'cohort', title: 'Adherence', runsAs: [], status: 'needs-app-change', picked: true }];
  assert.equal(publishable(items).length, 1);
  const calls = [];
  await openPullRequest({ token: 'tok', repo: 'o/r', analytics: publishable(items) }, stub(calls));
  const tree = calls.find(c => c.path === '/git/trees').body.tree;
  assert.deepStrictEqual(tree.map(e => e.path), ['fhir/analytics/cohort-vcei-htn-bp.json', 'fhir/manifest.json', 'catalog.json']);
  assert.equal(JSON.parse(tree[1].content).files.at(-1).role, 'analytic');
  assert.equal(JSON.parse(tree[2].content).analytics[0].requires, 'htn');
  assert.match(calls.find(c => c.path === '/git/refs').body.ref, /vcei\/analytics-/);
});
