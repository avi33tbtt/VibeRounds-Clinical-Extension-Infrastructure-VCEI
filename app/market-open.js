// Opens a published FHIR form for editing, and packages it again. The published FHIR is kept with each
// question and rule; only what the person changes is rewritten. No page code here, so it can be tested.
import { compile, TYPES } from './questionnaire.js';
import { parseRule, toPlanDefinition } from './rules.js';
import { jsonText, sha256 } from './export-cohort.js';
import { assertNoRecords } from './package-build.js';
import { patch, same } from './patch.js';

// What the builder shows for one published item.
export function readItem(src) {
  const locked = !TYPES.includes(src.type) || Boolean(src.item);
  const ext = end => src.extension?.find(e => e.url.endsWith(end));
  // Coded choices and value sets cannot be edited as lines of text.
  const fixed = src.type === 'choice' && (Boolean(src.answerValueSet) || (src.answerOption ?? []).some(o => typeof o.valueString !== 'string'));
  return { id: src.linkId, text: src.text ?? '', type: src.type, kind: 'other', unit: ext('/questionnaire-unit')?.valueCoding?.code ?? '',
    chart: ext('/chart')?.valueCode === 'trend' ? 'trend' : 'none', system: src.code?.[0]?.system ?? '', code: src.code?.[0]?.code ?? '',
    options: fixed ? [] : (src.answerOption ?? []).map(o => o.valueString), ...(locked && { locked }), ...(fixed && { fixed }), src };
}

export function toSpec(questionnaire) {
  const groups = (questionnaire.item ?? []).map(src => src.type === 'group'
    ? { id: src.linkId, title: src.text ?? '', items: (src.item ?? []).map(readItem), src }
    : { id: src.linkId, title: '', bare: true, items: [readItem(src)] });
  // New question ids must not repeat a published one.
  const ids = JSON.stringify(questionnaire).matchAll(/"linkId":"q(\d+)"/g);
  return { title: questionnaire.title ?? '', next: Math.max(0, ...[...ids].map(m => Number(m[1]))), groups, src: questionnaire };
}

// Actions Studio cannot edit stay in the plan, unchanged and in place.
export const lockedActions = plan => (plan?.action ?? []).filter(a => !parseRule(a));
export const editableRules = plan => (plan?.action ?? []).map(parseRule).filter(Boolean);

function compilePlan(plan, rules) {
  const action = toPlanDefinition(rules, { id: plan.id, title: plan.title }).action ?? [];
  (plan.action ?? []).forEach((a, i) => { if (!parseRule(a)) action.splice(i, 0, a); });
  const made = { ...plan, ...(action.length && { action }) };
  if (!action.length) delete made.action;
  return same(made, plan) ? plan : { ...made, status: 'draft' };
}

// base: { manifest, plan, text: { manifest, questionnaire, rules } }, as published.
// -> { manifest, files, notes }. With no edit every file is the published text, byte for byte.
export async function packageOpened(base, spec, rules) {
  const questionnaire = compile(spec);
  const plan = base.plan ? compilePlan(base.plan, rules)
    : rules.length ? toPlanDefinition(rules, { id: `${base.manifest.id}-rules`.slice(0, 64), title: `${questionnaire.title} alerts (draft)` }) : undefined;
  const parts = [['questionnaire', 'questionnaire.json', questionnaire, base.plan && spec.src], ['rules', 'rules.json', plan, base.plan]];
  const before = { questionnaire: spec.src, rules: base.plan };
  const files = [], listed = [];
  let changed = false;
  for (const [role, name, value] of parts) {
    if (!value) continue;
    const entry = base.manifest.files.find(f => f.role === role), path = entry?.path ?? name;
    const kept = entry && same(value, before[role]);
    const text = kept ? base.text[role] : jsonText(value);
    assertNoRecords(value, path);
    changed ||= !kept;
    files.push([path, text]);
    listed.push({ ...(entry ?? { path, role }), sha256: await sha256(text), bytes: new TextEncoder().encode(text).length });
  }
  const manifest = changed ? { ...base.manifest, status: 'draft', files: listed } : base.manifest;
  files.push(['manifest.json', changed ? jsonText(manifest) : base.text.manifest]);
  const notes = changed ? [`Edited, but still numbered ${manifest.version}. Publishing a new version is not built yet.`, ...(manifest.links ? ['The linked analytics are unchanged.'] : [])] : ['Unchanged from the published form.'];
  return { manifest, files, notes };
}

// The context a published form was made for, from its linked module or profile. Not confirmed.
export function contextOf(linked, title) {
  const module = linked?.module, profile = linked?.profile;
  const condition = profile?.analytic?.condition;
  const codes = module?.condition?.codes ?? [...(condition?.snomed ? [{ system: 'SNOMED', code: condition.snomed }] : []), ...(condition?.icd10 ? [{ system: 'ICD10', code: condition.icd10 }] : [])];
  if (!codes.length) return undefined;
  return { title: module?.title ?? profile?.title ?? title, synonyms: module?.condition?.terms ?? [], codes: codes.map(c => ({ system: c.system, code: c.code, display: '' })), confirmed: false };
}
