import test from 'node:test';
import assert from 'node:assert/strict';
import { openEmrPullRequest, emrCodes } from '../app/emr-pr.js';

const form = { format: 'vcei-form/1', id: 'x', version: '0.1.0', contexts: [{ system: 's', code: '1' }],
  sections: [{ id: 'a', title: 'A', fields: [{ id: 'q', label: 'Q', code: { system: 's', code: '2' } }] }] };
const stub = (calls, manifest) => async (url, init) => {
  const path = url.split('/repos/o/r')[1];
  calls.push({ path, body: init.body && JSON.parse(init.body) });
  if (path.startsWith('/contents/') && !manifest) return { ok: false, status: 404 };
  const reply = path.startsWith('/git/ref/') ? { object: { sha: 'h' } } : path === '/git/commits/h' ? { tree: { sha: 't' } }
    : path.startsWith('/contents/') ? { content: Buffer.from(JSON.stringify(manifest)).toString('base64') } : { sha: 'n', number: 3, html_url: 'u' };
  return { ok: true, status: 200, json: async () => reply };
};

test('the pull request adds only files under emr/ on a new branch', async () => {
  const calls = [];
  assert.equal((await openEmrPullRequest({ token: 't', repo: 'o/r', form }, stub(calls))).number, 3);
  assert.deepEqual(calls.find(c => c.path === '/git/trees').body.tree.map(e => e.path), ['emr/forms/x/0.1.0.json', 'emr/manifest.json']);
  assert.match(calls.find(c => c.path === '/git/refs').body.ref, /^refs\/heads\/vcei\/emr-x-\d+$/);
  assert.deepEqual(emrCodes(form).map(c => c.code), ['1', '2']);
});

test('a published version is not replaced', async () => {
  const manifest = { format: 'vcei-emr-manifest/1', files: [{ path: 'emr/forms/x/0.1.0.json', sha256: 'other' }] };
  const calls = [];
  await assert.rejects(openEmrPullRequest({ token: 't', repo: 'o/r', form }, stub(calls, manifest)), /new version/);
  assert.ok(!calls.some(c => c.body));
});

test('picked analytics are published and linked to the form version in emr/links.json', async () => {
  const calls = [], item = { id: 'bp-trend', scope: 'case', title: 'BP trend', status: 'ready', runsAs: ['lab-trends'] };
  const files = { 'emr/manifest.json': { format: 'vcei-emr-manifest/1', files: [] }, 'fhir/manifest.json': { files: [] }, 'catalog.json': {} };
  const fetcher = async (url, init) => {
    const at = url.split('/repos/o/r')[1], name = at.startsWith('/contents/') && at.slice(10).split('?')[0];
    calls.push({ at, body: init.body && JSON.parse(init.body) });
    if (name && !files[name]) return { ok: false, status: 404 };
    const reply = name ? { content: Buffer.from(JSON.stringify(files[name])).toString('base64') }
      : at.startsWith('/git/ref/') ? { object: { sha: 'h' } } : at === '/git/commits/h' ? { tree: { sha: 't' } } : { sha: 'n', number: 4, html_url: 'u' };
    return { ok: true, status: 200, json: async () => reply };
  };
  await openEmrPullRequest({ token: 't', repo: 'o/r', form, analytics: [item] }, fetcher);
  const tree = calls.find(c => c.at === '/git/trees').body.tree;
  assert.deepEqual(JSON.parse(tree.find(e => e.path === 'emr/links.json').content).forms,
    [{ id: 'x', version: '0.1.0', analytics: ['fhir/analytics/case-bp-trend.json'] }]);
  assert.equal(tree.length, 6);
});
