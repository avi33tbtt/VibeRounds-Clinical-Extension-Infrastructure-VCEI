// Turns the editable form spec into an SDC Questionnaire. The model never writes FHIR directly.
import { CHART_URL } from './chart.js';
import { patch, same } from './patch.js';
import { readItem } from './market-open.js';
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

function built(x) {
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

// A published item keeps what the builder does not edit: only the builder's own changes are applied to it.
function item(x) {
  if (x.locked) return x.src;
  if (!x.src) return built(x);
  const before = built(readItem(x.src)), after = built(x);
  const out = patch(x.src, { ...before, code: undefined, extension: undefined }, { ...after, code: undefined, extension: undefined });
  if (!same(before.code, after.code)) {
    const code = [...(after.code ?? []), ...(x.src.code?.slice(1) ?? [])];
    if (code.length) out.code = code; else delete out.code;
  }
  let extension = x.src.extension ?? [];
  for (const end of ['/questionnaire-unit', '-observationExtract', '/chart']) {
    const [was, now] = [before, after].map(o => o.extension?.find(e => e.url.endsWith(end)));
    if (same(was, now)) continue;
    const at = extension.findIndex(e => e.url.endsWith(end));
    extension = at < 0 ? [...extension, ...(now ? [now] : [])] : extension.toSpliced(at, 1, ...(now ? [now] : []));
  }
  if (extension.length) out.extension = extension; else delete out.extension;
  return out;
}

function compilePublished(spec) {
  const items = spec.groups.flatMap(g => {
    if (g.bare) return g.items.map(item);
    // a group goes when its last question is removed
    if (!g.items.length && g.src.item?.length) return [];
    const made = g.items.map(item);
    const out = patch(g.src, { text: g.src.text ?? '' }, { text: g.title });
    return [made.length ? { ...out, item: made } : out];
  });
  const out = patch(spec.src, { title: spec.src.title ?? '' }, { title: spec.title });
  if (items.length) out.item = items; else delete out.item;
  // any edit goes back to draft
  return same(out, spec.src) ? spec.src : { ...out, status: 'draft' };
}

export function compile(spec) {
  if (spec.src) return compilePublished(spec);
  const groups = spec.groups.filter(g => g.items.length).map(g => ({ linkId: g.id, text: g.title.trim() || 'Group', type: 'group', item: g.items.map(item) }));
  return { resourceType: 'Questionnaire', status: 'draft', experimental: true, title: spec.title.trim() || 'Untitled form', subjectType: ['Patient'],
    description: 'LLM draft. Synthetic data only. Not clinically reviewed. Codes not verified.', ...(groups.length && { item: groups }) };
}
