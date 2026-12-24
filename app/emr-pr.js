// Publishes an EMR form to the Marketplace as a pull request, under emr/ so the analytics apps never read it.
// It only ever creates a new branch and a PR: the base branch is read, never written.
import { sha256, jsonText } from './export-cohort.js';
import { MARKETPLACE } from './github-pr.js';
import { analyticRecord, catalogEntry } from './publish-analytics.js';

export const emrCodes = form => [...form.contexts.map(c => ({ ...c, where: 'Context' })),
  ...form.sections.flatMap(s => s.fields).flatMap(f => [...(f.code ? [{ ...f.code, where: f.label }] : []),
    ...(f.options ?? []).filter(o => o.code).map(o => ({ ...o.code, where: `${f.label}: ${o.label}` }))])];

export async function openEmrPullRequest({ token, repo = MARKETPLACE, form, analytics = [], note = '', base = 'main' }, fetcher = fetch) {
  if (!token?.trim()) throw new Error('Enter a GitHub token.');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Name the repository as owner/name.');
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(form.id) || !/^\d+\.\d+\.\d+$/.test(form.version)) throw new Error('The form id or version is not safe to use as a file name.');
  const api = async (path, body, missing) => {
    const res = await fetcher(`https://api.github.com/repos/${repo}${path}`, {
      method: body ? 'POST' : 'GET', cache: 'no-store',
      headers: { Authorization: `Bearer ${token.trim()}`, Accept: 'application/vnd.github+json' },
      ...(body && { body: JSON.stringify(body) })
    });
    if (res.status === 404 && missing) return null;
    if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${body ? 'POST' : 'GET'} ${path.split('?')[0]}.`);
    return res.json();
  };
  const head = (await api(`/git/ref/heads/${base}`)).object.sha;
  const tree = (await api(`/git/commits/${head}`)).tree.sha;
  const blob = await api(`/contents/emr/manifest.json?ref=${head}`, null, true);
  const manifest = blob ? JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(blob.content.replace(/\s/g, '')), c => c.charCodeAt(0))))
    : { format: 'vcei-emr-manifest/1', files: [] };

  const path = `emr/forms/${form.id}/${form.version}.json`, text = jsonText(form);
  const entry = { path, id: form.id, version: form.version, sha256: await sha256(text), bytes: new TextEncoder().encode(text).length };
  const before = manifest.files.find(f => f.path === path);
  if (before) throw new Error(before.sha256 === entry.sha256 ? 'This version is already published.' : 'This version is published with other content. Give the form a new version.');
  manifest.files = [...manifest.files, entry].sort((a, b) => a.path.localeCompare(b.path));

  const change = (at, content) => ({ path: at, mode: '100644', type: 'blob', content });
  const files = [change(path, text), change('emr/manifest.json', jsonText(manifest))];

  // Links live beside the forms, in emr/links.json, so the form format the EMR reads does not change.
  if (analytics.length) {
    const read = async (at, missing) => {
      const b = await api(`/contents/${at}?ref=${head}`, null, missing);
      return b && JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b.content.replace(/\s/g, '')), c => c.charCodeAt(0))));
    };
    const main = await read('fhir/manifest.json'), catalog = await read('catalog.json');
    const links = await read('emr/links.json', true) ?? { format: 'vcei-emr-links/1', forms: [] };
    const paths = [];
    for (const item of analytics) {
      const record = analyticRecord(item), at = `fhir/analytics/${record.scope}-${record.id}.json`, body = jsonText(record);
      paths.push(at);
      files.push(change(at, body));
      main.files = [...main.files.filter(f => f.path !== at), { path: at, role: 'analytic', sha256: await sha256(body), bytes: new TextEncoder().encode(body).length }];
      catalog.analytics = [...(catalog.analytics ?? []).filter(e => e.path !== at), catalogEntry(at, record)].sort((a, b) => a.path.localeCompare(b.path));
    }
    links.forms = [...links.forms, { id: form.id, version: form.version, analytics: paths }];
    files.push(change('emr/links.json', jsonText(links)), change('fhir/manifest.json', jsonText(main)), change('catalog.json', `${JSON.stringify(catalog, null, 1)}\n`));
  }
  const newTree = await api('/git/trees', { base_tree: tree, tree: files });
  const title = `VCEI: draft EMR form ${form.id} ${form.version}`;
  const commit = await api('/git/commits', { message: title, tree: newTree.sha, parents: [head] });
  const branch = `vcei/emr-${form.id}-${Date.now()}`;
  await api('/git/refs', { ref: `refs/heads/${branch}`, sha: commit.sha });
  const pr = await api('/pulls', { title, head: branch, base, draft: false,
    body: `Draft EMR form from VCEI Studio. Synthetic data only. Not clinically reviewed, not for clinical use.${note && `\n\n${note}`}` });
  return { url: pr.html_url, number: pr.number, branch };
}
