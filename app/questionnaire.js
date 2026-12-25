// Turns the editable form spec into an SDC Questionnaire. The model never writes FHIR directly.
import { CHART_URL } from './chart.js';
const SDC = 'http://hl7.org/fhir/uv/sdc/StructureDefinition/';
export const TYPES = ['decimal', 'integer', 'boolean', 'string', 'date', 'choice'];
export const FORM = { type: 'object', required: ['title', 'groups'], properties: { title: { type: 'string' }, groups: { type: 'array', minItems: 1, items: {
  type: 'object', required: ['title', 'items'], properties: { title: { type: 'string' }, items: { type: 'array', minItems: 1, items: {
    type: 'object', required: ['text', 'type'], properties: { text: { type: 'string' }, type: { type: 'string', enum: TYPES },
      kind: { type: 'string' }, unit: { type: 'string' }, system: { type: 'string' }, code: { type: 'string' }, options: { type: 'array', items: { type: 'string' } } } } } } } } } };

// Gives every group and item a linkId that stays the same through later edits.
export function withIds(spec) {
  let n = 0;
  return { ...spec, next: spec.groups.reduce((t, g) => t + g.items.length, 0),
    groups: spec.groups.map((g, i) => ({ ...g, id: `g${i + 1}`, items: g.items.map(x => ({ ...x, id: `q${++n}` })) })) };
}

function item(x) {
  const numeric = x.type === 'decimal' || x.type === 'integer';
  const options = (x.options ?? []).map(s => s.trim()).filter(Boolean);
  const out = { linkId: x.id, text: x.text.trim() || 'Untitled question', type: x.type === 'choice' && !options.length ? 'string' : x.type };
  if (x.system?.trim() && x.code?.trim()) out.code = [{ system: x.system.trim(), code: x.code.trim() }];
  if (out.type === 'choice') out.answerOption = options.map(o => ({ valueString: o }));
  if (numeric) {
    const extension = [];
    const unit = x.unit?.trim();
    if (unit) extension.push({ url: 'http://hl7.org/fhir/StructureDefinition/questionnaire-unit', valueCoding: { system: 'http://unitsofmeasure.org', code: unit, display: unit } });
    if (out.code) extension.push({ url: `${SDC}sdc-questionnaire-observationExtract`, valueBoolean: true });
    // a chart is on unless the author turned it off
    if (x.chart !== 'none') extension.push({ url: CHART_URL, valueCode: 'trend' });
    if (extension.length) out.extension = extension;
  }
  return out;
}

export function compile(spec) {
  const groups = spec.groups.filter(g => g.items.length).map(g => ({ linkId: g.id, text: g.title.trim() || 'Group', type: 'group', item: g.items.map(item) }));
  return { resourceType: 'Questionnaire', status: 'draft', experimental: true, title: spec.title.trim() || 'Untitled form', subjectType: ['Patient'],
    description: 'LLM draft. Synthetic data only. Not clinically reviewed. Codes not verified.', ...(groups.length && { item: groups }) };
}
