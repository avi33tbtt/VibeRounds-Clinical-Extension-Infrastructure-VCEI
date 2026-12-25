// Reads the published forms from the Marketplace. Public, no token. Every file used is checked against its
// manifest length and sha256 (Marketplace CONTRACT.md); on any difference nothing from the read is used.
import { sha256 } from './export-cohort.js';
import { MARKETPLACE } from './github-pr.js';

export const MARKET_BASE = `https://raw.githubusercontent.com/${MARKETPLACE}/main/`;

const safe = path => typeof path === 'string' && /^[\w.-]+(\/[\w.-]+)*$/.test(path) && !path.split('/').includes('..');

// -> [{ kind: 'fhir' | 'emr', id, version, status, title, rules, path, content }], sorted by kind and id.
export async function readForms(fetcher = fetch, base = MARKET_BASE) {
  const get = async path => {
    if (!safe(path)) throw new Error(`The Marketplace lists an unsafe path: ${path}.`);
    const res = await fetcher(`${base}${path}`, { cache: 'no-store', credentials: 'omit' });
    if (!res.ok) throw new Error(`The Marketplace answered ${res.status} for ${path}.`);
    return new Uint8Array(await res.arrayBuffer());
  };
  const parse = (bytes, path) => {
    try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error(`${path} is not JSON.`); }
  };
  const manifest = async (path, format) => {
    const made = parse(await get(path), path);
    if (made.format !== format || !Array.isArray(made.files)) throw new Error(`${path} is not in the ${format} format.`);
    return made;
  };
  const checked = async (path, entry) => {
    const bytes = await get(path);
    if (bytes.length !== entry.bytes || await sha256(bytes) !== entry.sha256) throw new Error(`${path} does not match its checksum. Nothing was read; try again later.`);
    raw.set(path, new TextDecoder().decode(bytes));
    return parse(bytes, path);
  };
  const raw = new Map();

  const [market, emr] = [await manifest('fhir/manifest.json', 'vibe-market-fhir/1'), await manifest('emr/manifest.json', 'vcei-emr-manifest/1')];
  const listed = new Map(market.files.map(f => [f.path, f]));
  const forms = [];
  for (const entry of market.files.filter(f => f.role === 'form-package')) {
    const dir = entry.path.slice(0, entry.path.lastIndexOf('/') + 1);
    const pack = await checked(entry.path, entry), content = { manifest: pack, text: { manifest: raw.get(entry.path) } };
    // A package file is checked against the package's list and the Marketplace's.
    for (const file of pack.files ?? []) {
      const path = `${dir}${file.path}`, outer = listed.get(path);
      if (!['questionnaire', 'rules'].includes(file.role)) continue;
      if (!outer || outer.sha256 !== file.sha256) throw new Error(`${path} is listed differently in the two manifests. Nothing was read.`);
      content[file.role] = await checked(path, file);
      content.text[file.role] = raw.get(path);
    }
    if (!content.questionnaire) throw new Error(`${entry.path} holds no questionnaire.`);
    // The linked module or profile says which condition the form is for.
    const links = [['module', pack.links?.cohort?.module, 'cohort/modules'], ['profile', pack.links?.case?.profile, 'case/profiles']];
    for (const [name, key, folder] of links) {
      const path = `fhir/${folder}/${key}.json`;
      if (key && listed.has(path)) content.linked = { ...content.linked, [name]: await checked(path, listed.get(path)) };
    }
    forms.push({ kind: 'fhir', id: pack.id, version: pack.version, status: pack.status, title: content.questionnaire.title || pack.id,
      rules: content.rules?.action?.length ?? 0, path: entry.path, content });
  }
  for (const entry of emr.files) {
    const form = await checked(entry.path, entry);
    const rules = (form.sections ?? []).flatMap(s => s.fields ?? []).reduce((n, f) => n + (f.rules?.length ?? 0), 0);
    forms.push({ kind: 'emr', id: form.id, version: form.version, status: form.status, title: form.title || form.id, rules, path: entry.path, content: { form } });
  }
  return forms.sort((a, b) => `${a.kind} ${a.id} ${a.version}`.localeCompare(`${b.kind} ${b.id} ${b.version}`, 'en', { numeric: true }));
}
