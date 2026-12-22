// Fills a Questionnaire from one patient's imported Observations. Units are never converted.
import { patientOf, dateOf, unitOf } from './profile.js';

const unitExt = item => item.extension?.find(e => e.url.endsWith('/questionnaire-unit'))?.valueCoding?.code;
export const matches = (resource, coding) => (resource.code?.coding ?? []).some(c => c.system === coding.system && c.code === coding.code);
export const observationsFor = (resources, patient, coding) => resources
  .filter(r => r.resourceType === 'Observation' && !['entered-in-error', 'cancelled'].includes(r.status) && patientOf(r) === patient && matches(r, coding))
  .sort((a, b) => dateOf(b).localeCompare(dateOf(a)));

function valueFor(item, o) {
  if (item.type === 'decimal' || item.type === 'integer') {
    const q = o.valueQuantity;
    if (!q) return { why: 'latest value is not a number' };
    const want = unitExt(item), has = q.code ?? q.unit;
    if (want && want !== has) return { why: `unit differs (${unitOf(o)}, form uses ${want})` };
    if (item.type === 'integer' && !Number.isInteger(q.value)) return { why: 'latest value is not a whole number' };
    return { value: q.value, unit: has };
  }
  const text = o.valueString ?? o.valueCodeableConcept?.text ?? o.valueCodeableConcept?.coding?.[0]?.display;
  if (item.type === 'boolean') return typeof o.valueBoolean === 'boolean' ? { value: o.valueBoolean } : { why: 'latest value is not yes or no' };
  if (item.type === 'date') return o.valueDateTime ? { value: o.valueDateTime.slice(0, 10) } : { why: 'latest value is not a date' };
  if (text === undefined) return { why: 'latest value is not text' };
  if (item.type === 'choice' && !item.answerOption?.some(a => a.valueString === text)) return { why: `"${text}" is not one of the options` };
  return { value: text };
}

// One row per question: { linkId, text, filled, value, unit, date } or { ..., why }.
export function prefill(questionnaire, resources, patient) {
  const out = [];
  (function walk(items = []) {
    for (const item of items) {
      if (item.type === 'group') { walk(item.item); continue; }
      const row = { linkId: item.linkId, text: item.text, filled: false };
      const latest = item.code?.length ? observationsFor(resources, patient, item.code[0])[0] : null;
      if (!item.code?.length) row.why = 'question has no code';
      else if (!latest) row.why = 'no data';
      else {
        const v = valueFor(item, latest);
        Object.assign(row, v, { filled: !v.why, date: dateOf(latest) });
      }
      out.push(row);
    }
  })(questionnaire.item);
  return out;
}
