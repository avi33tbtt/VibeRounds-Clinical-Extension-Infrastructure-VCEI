// Builds a package from the drafts only. Imported data is never an input, and patient records are refused.
import { jsonText, sha256, exportCohort } from './export-cohort.js';
import { exportCase } from './export-case.js';
import { toPlanDefinition } from './rules.js';

const PATIENT_RECORDS = ['Patient', 'Observation', 'Condition', 'MedicationStatement', 'MedicationRequest', 'QuestionnaireResponse', 'Encounter', 'Bundle'];

export function assertNoRecords(value, where) {
  if (!value || typeof value !== 'object') return;
  if (PATIENT_RECORDS.includes(value.resourceType)) throw new Error(`${where} holds a ${value.resourceType} record; it cannot be packaged.`);
  for (const v of Object.values(value)) assertNoRecords(v, where);
}

// -> { manifest, files: [[path, text]], notes: [what was left out] }
export async function buildPackage({ id, version = '0.1.0', questionnaire, rules = [], options }) {
  if (!questionnaire) throw new Error('Draft a form first.');
  const parts = [['questionnaire.json', 'questionnaire', questionnaire]], notes = [];
  if (rules.length) parts.push(['rules.json', 'rules', toPlanDefinition(rules, { id: `${id}-rules`.slice(0, 64), title: `${options?.title || id} alerts (draft)` })]);
  if (options) {
    try { const c = exportCase(questionnaire, options); parts.push(['case/pathway.json', 'case', c.pathway], ['case/profile.json', 'case', c.profile]); }
    catch (e) { notes.push(`No case files: ${e.message}`); }
    try { const c = await exportCohort(questionnaire, { ...options, key: options.key.slice(0, 31).replace(/-$/, '') }); parts.push(['cohort/module.json', 'cohort', c.module], ['cohort/rules.json', 'cohort', c.pack]); }
    catch (e) { notes.push(`No cohort files: ${e.message}`); }
  }
  const files = [], listed = [];
  for (const [path, role, value] of parts) {
    assertNoRecords(value, path);
    const text = jsonText(value);
    files.push([path, text]);
    listed.push({ path, role, sha256: await sha256(text), bytes: new TextEncoder().encode(text).length });
  }
  const json = path => { const f = files.find(x => x[0] === path); return f && JSON.parse(f[1]); };
  const links = {
    ...(json('case/profile.json') && { case: { pathway: json('case/pathway.json').key, profile: json('case/profile.json').key } }),
    ...(json('cohort/module.json') && { cohort: { module: json('cohort/module.json').key } })
  };
  const manifest = { format: 'vcei-package/1', id, version, status: 'draft', ...(Object.keys(links).length && { links }), files: listed };
  files.push(['manifest.json', jsonText(manifest)]);
  return { manifest, files, notes };
}
