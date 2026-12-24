// Publishes a draft package to the Marketplace as a pull request. It only ever creates a new branch
// and a PR: the base branch is read, never written.
import { sha256, jsonText } from './export-cohort.js';
import { assertNoRecords } from './package-build.js';
import { analyticRecord, catalogEntry } from './publish-analytics.js';

export const MARKETPLACE = 'avi33tbtt/Vibe-Rounds---Marketplace';
const ROLES = { questionnaire: 'form', rules: 'form-rules' }; // fhir/forms holds only these
const bytes = text => new TextEncoder().encode(text).length;
// Connected analytics go where the apps already install them.
const linked = links => [
  ...(links?.case ? [['case/pathway.json', `fhir/case/pathways/${links.case.pathway}.json`, 'template'], ['case/profile.json', `fhir/case/profiles/${links.case.profile}.json`, 'profile']] : []),
  ...(links?.cohort ? [['cohort/module.json', `fhir/cohort/modules/${links.cohort.module}.json`, 'disease-module'], ['cohort/rules.json', `fhir/cohort/modules/rules/${links.cohort.module}.rules.json`, 'disease-rules']] : [])
];

export async function openPullRequest({ token, repo = MARKETPLACE, manifest, files = [], analytics = [], base = 'main' }, fetcher = fetch) {
  if (!token?.trim()) throw new Error('Enter a GitHub token.');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Name the repository as owner/name.');
  if (!manifest && !analytics.length) throw new Error('Pick at least one analytic, or draft a form.');
  if (manifest && !/^[a-z0-9][a-z0-9-]{0,63}$/.test(manifest.id)) throw new Error('The package id is not safe to use as a folder name.');
  const api = async (path, body) => {
    const res = await fetcher(`https://api.github.com/repos/${repo}${path}`, {
      method: body ? 'POST' : 'GET', cache: 'no-store',
      headers: { Authorization: `Bearer ${token.trim()}`, Accept: 'application/vnd.github+json' },
      ...(body && { body: JSON.stringify(body) })
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${body ? 'POST' : 'GET'} ${path.split('?')[0]}.${res.status === 403 || res.status === 404 ? ' The token needs Contents and Pull requests write access to this repository.' : ''}`);
    return res.json();
  };
  const head = (await api(`/git/ref/heads/${base}`)).object.sha;
  const tree = (await api(`/git/commits/${head}`)).tree.sha;
  const read = async path => {
    const blob = await api(`/contents/${path}?ref=${head}`);
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(blob.content.replace(/\s/g, '')), c => c.charCodeAt(0))));
  };
  const main = await read('fhir/manifest.json'), catalog = await read('catalog.json');
  const upsert = (list, entry, key, by) => [...(list ?? []).filter(x => x[key] !== entry[key]), entry].sort((a, b) => (a[by] < b[by] ? -1 : 1));

  const all = [];
  let dir;
  if (manifest) {
    dir = `fhir/forms/${manifest.id}`;
    const listed = manifest.files.filter(f => ROLES[f.role]);
    const chosen = listed.map(f => [f.path, files.find(([p]) => p === f.path)[1], ROLES[f.role]]);
    chosen.forEach(([path, text]) => assertNoRecords(JSON.parse(text), path));
    chosen.push(['manifest.json', jsonText({ ...manifest, files: listed }), 'form-package']);
    all.push(...chosen.map(([name, text, role]) => [`${dir}/${name}`, text, role]));
    for (const [from, to, role] of linked(manifest.links)) {
      const text = files.find(([p]) => p === from)?.[1];
      if (!text) throw new Error(`The package links ${from} but does not hold it.`);
      // Only VCEI's own keys: a publish must never replace a built-in disease.
      if (!/^fhir\/.*\/vcei-[a-z0-9-]+(\.rules)?\.json$/.test(to)) throw new Error('Connected analytics need a key that starts with vcei-.');
      assertNoRecords(JSON.parse(text), from);
      all.push([to, text, role]);
    }
    const q = JSON.parse(files.find(([p]) => p === 'questionnaire.json')[1]);
    catalog.forms = upsert(catalog.forms, { id: manifest.id, version: manifest.version, status: manifest.status, title: q.title || manifest.id, links: manifest.links || null }, 'id', 'id');
  }
  for (const item of analytics) {
    const record = analyticRecord(item, manifest?.id), path = `fhir/analytics/${record.scope}-${record.id}.json`;
    assertNoRecords(record, path);
    all.push([path, jsonText(record), 'analytic']);
    catalog.analytics = upsert(catalog.analytics, catalogEntry(path, record), 'path', 'path');
  }
  const entries = await Promise.all(all.map(async ([path, text, role]) => ({ path, role, sha256: await sha256(text), bytes: bytes(text) })));
  const old = dir ? main.files.filter(f => f.path.startsWith(`${dir}/`)).map(f => f.path) : [];
  main.files = [...main.files.filter(f => !old.includes(f.path) && !entries.some(e => e.path === f.path)), ...entries];
  const change = (path, content) => ({ path, mode: '100644', type: 'blob', content });
  const newTree = await api('/git/trees', { base_tree: tree, tree: [
    ...all.map(([path, text]) => change(path, text)),
    ...old.filter(p => !entries.some(e => e.path === p)).map(path => ({ path, mode: '100644', type: 'blob', sha: null })),
    change('fhir/manifest.json', jsonText(main)),
    change('catalog.json', `${JSON.stringify(catalog, null, 1)}\n`)
  ] });
  const title = manifest ? `VCEI: draft package ${manifest.id} ${manifest.version}` : `VCEI: ${analytics.length} draft analytic(s)`;
  const commit = await api('/git/commits', { message: title, tree: newTree.sha, parents: [head] });
  const branch = `vcei/${manifest?.id ?? 'analytics'}-${Date.now()}`;
  await api('/git/refs', { ref: `refs/heads/${branch}`, sha: commit.sha });
  const pr = await api('/pulls', { title, head: branch, base, draft: false,
    body: 'Draft package from VCEI Studio. Synthetic data only. Not clinically reviewed, not for clinical use.' });
  return { url: pr.html_url, number: pr.number, branch };
}
