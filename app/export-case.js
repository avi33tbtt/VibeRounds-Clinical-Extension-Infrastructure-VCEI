// Turns a form's LOINC lab questions into a Case app pathway and profile. The app builds the analytic
// `<key>-review` from the profile. It reports values only: no thresholds or judgements are exported.
import { REGISTRY } from './analytics-registry.js';
import { keyFor } from './keys.js';

const LOINC = 'http://loinc.org';
const UNIT = /^[A-Za-z0-9%{}\[\]\/._^*-]{1,30}$/; // the Case app's rule
const STEPS = ['case-snapshot', 'problem-list', null, 'lab-trends', 'medication-history'];
const LAYOUT = ['Snapshot', 'Problems', 'Latest values', 'Labs and vitals', 'Medications'];
// The parts an author can leave out; the review of the form's own labs (null above) is always kept.
export const CASE_PARTS = STEPS.map((id, i) => ({ id, title: LAYOUT[i] })).filter(p => p.id);

const leaves = (items = []) => items.flatMap(i => i.type === 'group' ? leaves(i.item) : [i]);

export function exportCase(questionnaire, { key, title, snomed, icd10, terms, parts, formName }) {
  if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(key)) throw new Error('The key needs lower case letters, digits and hyphens (40 at most).');
  if (/^(ckd|dm2|htn)-/.test(key)) throw new Error('That key is reserved by a built-in disease.');
  if (!/^\d{5,18}$/.test(snomed ?? '') && !/^[A-Z]\d{2}(\.[0-9A-Z]{1,4})?$/.test(icd10 ?? '')) throw new Error('The context needs a SNOMED CT or ICD-10 code.');
  const labs = [], skipped = [];
  for (const item of leaves(questionnaire.item)) {
    const loinc = item.code?.find(c => c.system === LOINC)?.code;
    const unit = item.extension?.find(e => e.url.endsWith('/questionnaire-unit'))?.valueCoding?.code;
    const why = !loinc || !/^\d{1,7}-\d$/.test(loinc) ? 'no LOINC code' : !unit || !UNIT.test(unit) ? `unit ${unit ?? '(none)'} is not accepted by the Case app`
      : labs.some(l => l.name === item.text || l.loinc === loinc) ? 'repeats another question' : labs.length === 10 ? 'the Case app takes 10 labs at most' : '';
    if (why) skipped.push({ text: item.text, why });
    else labs.push({ name: item.text.slice(0, 90), loinc, unit });
  }
  if (!labs.length) throw new Error('No question has both a LOINC code and a unit the Case app accepts.');

  const review = `${key}-review`, modes = ['v1', 'v2', 'v4'];
  const keep = STEPS.map((id, i) => ({ id, title: LAYOUT[i] })).filter(p => !p.id || !parts || parts.includes(p.id));
  const steps = keep.map(({ id }) => ({ analytic: id ?? review, params: {}, modes, optional: false }));
  for (const s of steps) if (s.analytic !== review && !REGISTRY.case.analytics.some(a => a.id === s.analytic)) throw new Error(`${s.analytic} is not available yet.`);
  const pathway = { key, title: `${title}${formName ? `: ${formName}` : ''} review`.slice(0, 120), status: 'starter',
    appliesWhen: { conditions: (terms?.length ? terms : [title]).slice(0, 20).map(t => t.slice(0, 60)), minData: ['problems'] }, steps,
    layout: keep.map((p, step) => ({ step, title: p.title })),
    narrative: ['Demo starter template, LLM draft, not clinician reviewed. Not for clinical use.', '{stepsRun} step(s) ran and {stepsSkipped} did not, for {caseCount} case(s) as of {asOf} in {mode}.'] };
  const condition = { ...(snomed && { snomed }), ...(icd10 && { icd10 }) };
  const profile = { key, title: title.slice(0, 100), template: key,
    analytic: { condition, labs },
    summary: labs.map(l => ({ name: `${l.name} (${l.unit})`, when: [review], from: [{ analytic: review, values: [`Latest ${l.name} (${l.unit})`], day: `${l.name} date` }] })),
    charts: labs.map((l, i) => ({ id: `detail-chart-${i + 1}`, analytic: review, mode: 'V4', chart: 'line', value: l.name, unit: l.unit, pairedWith: 'detail' })),
    drillCodes: labs.map(l => ({ analytic: review, resource: 'Observation', system: 'LOINC', code: l.loinc, source: 'sql:labseries' })) };
  return { pathway, profile, skipped };
}

// With a form name the key is per form, so a second form for a disease does not replace the first.
export function fromContext(context, formName) {
  const code = part => context?.codes?.find(c => c.system.toLowerCase().includes(part))?.code?.trim();
  const slug = (context?.title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return { key: formName ? keyFor(context?.title, formName) : `vcei-${slug}`.slice(0, 40).replace(/-$/, ''), ...(formName && { formName }), title: context?.title ?? '', snomed: code('snomed'), icd10: code('icd'), terms: [context?.title, ...(context?.synonyms ?? [])].filter(Boolean).map(t => t.toLowerCase()) };
}
