import test from 'node:test';
import assert from 'node:assert';
import { readForms } from '../app/market-read.js';
import { sha256, jsonText } from '../app/export-cohort.js';

async function market() {
  const files = new Map();
  const add = async (path, value) => {
    const text = jsonText(value);
    files.set(path, text);
    return { path, sha256: await sha256(text), bytes: new TextEncoder().encode(text).length };
  };
  const q = await add('fhir/forms/a/questionnaire.json', { resourceType: 'Questionnaire', title: 'Form A' });
  const r = await add('fhir/forms/a/rules.json', { resourceType: 'PlanDefinition', action: [{}, {}] });
  const pack = await add('fhir/forms/a/manifest.json', { id: 'a', version: '0.1.0', status: 'draft',
    files: [{ ...q, path: 'questionnaire.json', role: 'questionnaire' }, { ...r, path: 'rules.json', role: 'rules' }] });
  await add('fhir/manifest.json', { format: 'vibe-market-fhir/1', files: [{ ...pack, role: 'form-package' }, { ...q, role: 'form' }, { ...r, role: 'form-rules' }] });
  const emr = await add('emr/forms/b/0.2.0.json', { id: 'b', version: '0.2.0', status: 'draft', title: 'Form B é', sections: [{ fields: [{ rules: [{}] }, {}] }] });
  await add('emr/manifest.json', { format: 'vcei-emr-manifest/1', files: [emr] });
  return files;
}
const serve = files => async url => {
  const text = files.get(url.replace('m/', ''));
  return { ok: text !== undefined, status: text === undefined ? 404 : 200, arrayBuffer: async () => new TextEncoder().encode(text).buffer };
};

test('lists FHIR and EMR forms with title, version, status and rule count', async () => {
  const forms = await readForms(serve(await market()), 'm/');
  assert.deepStrictEqual(forms.map(f => [f.kind, f.id, f.title, f.version, f.status, f.rules]),
    [['emr', 'b', 'Form B é', '0.2.0', 'draft', 1], ['fhir', 'a', 'Form A', '0.1.0', 'draft', 2]]);
});
test('a changed file stops the whole read, even at the same length', async () => {
  for (const path of ['fhir/forms/a/manifest.json', 'fhir/forms/a/questionnaire.json', 'fhir/forms/a/rules.json', 'emr/forms/b/0.2.0.json']) {
    const files = await market();
    files.set(path, files.get(path).replace(/\n$/, ' '));
    await assert.rejects(readForms(serve(files), 'm/'), /does not match its checksum/, path);
  }
});
test('a missing file or an unsafe path stops the read', async () => {
  const files = await market();
  files.delete('fhir/forms/a/rules.json');
  await assert.rejects(readForms(serve(files), 'm/'), /404/);
  files.set('emr/manifest.json', jsonText({ format: 'vcei-emr-manifest/1', files: [{ path: '../x.json' }] }));
  files.set('fhir/manifest.json', jsonText({ format: 'vibe-market-fhir/1', files: [] }));
  await assert.rejects(readForms(serve(files), 'm/'), /unsafe path/);
});
