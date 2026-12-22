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
  assert.deepStrictEqual(tree.filter(e => e.content).map(e => e.path), ['fhir/forms/x/questionnaire.json', 'fhir/forms/x/rules.json', 'fhir/forms/x/manifest.json', 'fhir/manifest.json']);
  assert.equal(calls.at(-1).body.base, 'main');
});
test('no token, no request', async () => {
  const calls = [];
  await assert.rejects(openPullRequest({ token: '', repo: 'o/r', manifest: { id: 'x' }, files: [] }, stub(calls)), /token/);
  assert.equal(calls.length, 0);
});
