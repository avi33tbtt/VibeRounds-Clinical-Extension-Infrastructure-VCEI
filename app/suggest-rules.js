// The model drafts alert rules for a form's numeric coded questions. Anything that does not fit
// the form is dropped and named. A suggestion is not a rule of the form, and never has a source or reviewer.
import { askJson } from './llm.js';
import { LEVELS, OPERATORS, toPlanDefinition } from './rules.js';

const text = { type: 'string' };
// Loose on purpose: one bad rule is dropped with a reason instead of rejecting the whole answer.
export const SUGGESTIONS = { type: 'object', required: ['rules'], properties: { rules: { type: 'array', items: { type: 'object' } } } };

export const ruleQuestions = spec => spec.groups.flatMap(g => g.items)
  .filter(x => (x.type === 'decimal' || x.type === 'integer') && x.system?.trim() && x.code?.trim() && x.unit?.trim())
  .map(x => ({ question: x.text, system: x.system.trim(), code: x.code.trim(), unit: x.unit.trim() }));

export async function askForRules(settings, context, questions, fetcher) {
  if (!questions.length) throw new Error('No numeric question has both a code and a unit, so there is nothing to suggest rules for.');
  const prompt = `Alert rules for review. Context: ${JSON.stringify(context)}. Questions: ${JSON.stringify(questions)}. At most 12 rules, only on these questions, copying system, code and unit exactly. Each rule has title, system, code, unit, op (one of ${OPERATORS.join(' ')}), value (a number), level (${LEVELS.join(', ')}) and message.`;
  return (await askJson(settings, prompt, SUGGESTIONS, fetcher)).rules;
}

const OP_NAMES = { '<': 'lt', '<=': 'le', '>': 'gt', '>=': 'ge' };
const clean = v => typeof v === 'string' ? v.trim() : '';
const ruleId = r => `s-${r.code.code}-${OP_NAMES[r.op]}-${r.value}-${r.level}`.replace(/[^A-Za-z0-9.-]/g, '-').slice(0, 64);
// Two rules are the same when they would fire alike; the wording does not matter.
const alike = (a, b) => ['unit', 'op', 'value', 'level'].every(k => a[k] === b[k]) && a.code.system === b.code.system && a.code.code === b.code.code;
export const isApplied = (existing, rule) => existing.some(r => alike(r, rule));

// Adds the ticked suggestions, as edited, to a form's rules. One bad rule stops all of them.
export function applyRules(existing, picked) {
  const rules = [...existing];
  for (const p of picked) {
    const rule = { ...p, message: clean(p.message) };
    if (!rule.message) throw new Error(`${rule.title}: it needs a message.`);
    try { toPlanDefinition([rule], { id: 'draft', title: 'Draft rules' }); } catch { throw new Error(`${rule.title}: it needs a number and a level.`); }
    if (isApplied(rules, rule)) continue;
    const base = ruleId(rule);
    let id = base, n = 2;
    while (rules.some(r => r.id === id)) id = `${base.slice(0, 60)}-${n++}`;
    rules.push({ ...rule, id });
  }
  return rules;
}

// -> { rules, dropped: [why] }. Checked against the form as it is now.
export function checkSuggestions(raw, questions) {
  const rules = [], dropped = [];
  for (const r of raw) {
    const title = clean(r.title), message = clean(r.message), code = clean(r.code), unit = clean(r.unit);
    const drop = why => dropped.push(`${title || code || 'Untitled rule'}: ${why}`);
    const same = questions.filter(q => q.code === code && q.system === clean(r.system));
    if (!same.length) { drop(`code ${code || '(none)'} is not on a numeric question of this form.`); continue; }
    if (!same.some(q => q.unit === unit)) { drop(`unit ${unit || '(none)'} is not the unit on the form (${same[0].unit}).`); continue; }
    if (!title || !message) { drop('it has no title or no message.'); continue; }
    const rule = { title, code: { system: same[0].system, code }, unit, op: r.op, value: r.value, level: r.level, message };
    rule.id = ruleId(rule);
    try { toPlanDefinition([rule], { id: 'draft', title: 'Draft rules' }); } catch (e) { drop(e.message.replace(/Rule \S+ needs/, 'it needs')); continue; }
    if (isApplied(rules, rule)) { drop('it repeats another suggestion.'); continue; }
    rules.push(rule);
  }
  return { rules, dropped };
}
