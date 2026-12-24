// Turns a form's lab questions into a Cohort app disease module and its rule pack. Only the overview
// analytic is used. No thresholds or goals are exported: those need a named clinician.
import { REGISTRY } from './analytics-registry.js';

const leaves = (items = []) => items.flatMap(i => i.type === 'group' ? leaves(i.item) : [i]);
export const jsonText = value => `${JSON.stringify(value, null, 2)}\n`;
export async function sha256(bytes) {
  const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function exportCohort(questionnaire, { key, title, snomed, icd10, terms, formName }) {
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(key)) throw new Error('The cohort key needs 2 to 31 lower case letters, digits or hyphens.');
  const codes = [...(snomed ? [{ system: 'SNOMED', code: snomed }] : []), ...(icd10 ? [{ system: 'ICD10', code: icd10 }] : [])];
  if (!codes.length) throw new Error('The context needs a SNOMED CT or ICD-10 code.');
  const labs = [], skipped = [];
  for (const item of leaves(questionnaire.item)) {
    const loinc = item.code?.find(c => c.system === 'http://loinc.org')?.code;
    const unit = item.extension?.find(e => e.url.endsWith('/questionnaire-unit'))?.valueCoding?.code;
    const name = item.text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const why = !loinc || !unit ? 'no LOINC code and unit' : !REGISTRY.cohort.labCodes.includes(loinc) ? `the Cohort app has no range for LOINC ${loinc}`
      : labs.some(l => l.loinc === loinc || l.name === name) ? 'repeats another question' : '';
    if (why) skipped.push({ text: item.text, why });
    else labs.push({ name, loinc, unit });
  }
  if (!labs.length) throw new Error('No question is a lab the Cohort app accepts.');
  const pack = { schema: REGISTRY.cohort.packSchema, id: `${key}.rules`, version: '0.1.0', status: 'demo',
    _comment: 'LLM draft. Holds no thresholds. Not clinician reviewed.', publisher: 'vcei', origin: 'ai-draft',
    runtime: { requires: [] }, compatibleApps: [{ app: 'cohort' }], dataEgress: 'none', thresholds: {} };
  const module = { schema: REGISTRY.cohort.moduleSchema, key, title: formName ? `${title}: ${formName}`.slice(0, 100) : title, version: '0.1.0', status: 'demo',
    rules: { id: pack.id, version: pack.version, checksum: `sha256:${await sha256(jsonText(pack))}` },
    condition: { codes, terms: terms?.length ? terms : [title.toLowerCase()], ...(icd10 && { icd10Pattern: `${icd10}%` }) },
    labs, analytics: ['overview'] };
  return { module, pack, skipped };
}
