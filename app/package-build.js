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

// The files of one analytics scope ('case' | 'cohort') for a form, with the title the author chose, if any.
// The preview and the package both come from here, so they cannot differ. Throws when the form has nothing usable.
export async function connectedAnalytics(scope, questionnaire, options, connected = {}) {
  const title = connected[`${scope}Title`]?.trim().slice(0, 100);
  if (scope === 'case') {
    const made = exportCase(questionnaire, { ...options, parts: connected.case });
    if (title) made.pathway.title = made.profile.title = title;
    return made;
  }
  const made = await exportCohort(questionnaire, { ...options, key: options.key.slice(0, 31).replace(/-$/, '') });
  if (title) made.module.title = title;
  return made;
}

// -> { manifest, files: [[path, text]], notes: [what was left out] }
// connected: which analytics go with the form. { case: false | [optional part ids], cohort: false | true }; left out means all.
export async function buildPackage({ id, version = '0.1.0', questionnaire, rules = [], options, connected = {} }) {
  if (!questionnaire) throw new Error('Draft a form first.');
  const parts = [['questionnaire.json', 'questionnaire', questionnaire]], notes = [];
  if (rules.length) parts.push(['rules.json', 'rules', toPlanDefinition(rules, { id: `${id}-rules`.slice(0, 64), title: `${options?.title || id} alerts (draft)` })]);
  if (options) {
    if (connected.case !== false) try { const c = await connectedAnalytics('case', questionnaire, options, connected); for (const x of c.skipped) notes.push(`Case analytics leave out ${x.text}: ${x.why}.`); parts.push(['case/pathway.json', 'case', c.pathway], ['case/profile.json', 'case', c.profile]); }
    catch (e) { notes.push(`No case files: ${e.message}`); }
    if (connected.cohort !== false) try { const c = await connectedAnalytics('cohort', questionnaire, options, connected); for (const x of c.skipped) notes.push(`Cohort analytics leave out ${x.text}: ${x.why}.`); parts.push(['cohort/module.json', 'cohort', c.module], ['cohort/rules.json', 'cohort', c.pack]); }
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
