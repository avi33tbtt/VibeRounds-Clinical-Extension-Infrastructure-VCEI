import test from 'node:test';
import assert from 'node:assert/strict';
import { ruleQuestions, askForRules, checkSuggestions, applyRules, isApplied } from '../app/suggest-rules.js';

const lab = { text: 'HbA1c', type: 'decimal', unit: '%', system: 'http://loinc.org', code: '4548-4' };
const spec = { groups: [{ items: [lab, { ...lab, text: 'No unit', unit: '' }, { ...lab, text: 'No code', code: ' ' }, { ...lab, text: 'Words', type: 'string' }] }] };
const good = { title: 'High HbA1c', system: lab.system, code: lab.code, unit: '%', op: '>', value: 9, level: 'warning', message: 'Check.' };
const model = rules => { const f = async (url, o) => { f.prompt = JSON.parse(o.body).messages[1].content; return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ rules }) } }] }) }; }; return f; };
const settings = { key: 'k', model: 'm' };

test('only numeric questions with code and unit are offered to the model', async () => {
  assert.deepEqual(ruleQuestions(spec).map(q => q.question), ['HbA1c']);
  const f = model([good]);
  assert.equal((await askForRules(settings, { title: 'T2DM' }, ruleQuestions(spec), f)).length, 1);
  assert.doesNotMatch(f.prompt, /No unit|No code|Words/);
  await assert.rejects(askForRules(settings, {}, [], f), /nothing to suggest/);
});

test('rules that do not fit the form or do not compile are dropped and named', async () => {
  const bad = [{ code: '999-9' }, { system: 'http://snomed.info/sct' }, { unit: 'mmol/mol' }, { op: '=' }, { value: '9' }, { level: 'urgent' }, { message: '' }]
    .map((change, i) => ({ ...good, title: `bad${i}`, ...change }));
  const raw = await askForRules(settings, {}, ruleQuestions(spec), model([good, ...bad, good]));
  const { rules, dropped } = checkSuggestions(raw, ruleQuestions(spec));
  assert.deepEqual(rules.map(r => r.title), ['High HbA1c']);
  assert.equal(dropped.length, 8);
  bad.forEach((b, i) => assert.ok(dropped[i].startsWith(b.title)));
  assert.match(dropped[7], /repeats/);
});

test('the model cannot set a source or a reviewer', () => {
  const [rule] = checkSuggestions([{ ...good, evidence: { source: 'made up', reviewedBy: 'Dr X' }, reviewedBy: 'Dr X' }], ruleQuestions(spec)).rules;
  assert.doesNotMatch(JSON.stringify(rule), /made up|Dr X/);
});

test('applying adds ticked rules as edited, without duplicates', () => {
  const [rule] = checkSuggestions([good], ruleQuestions(spec)).rules;
  const once = applyRules([], [rule, { ...rule, message: 'Other words' }]);
  assert.equal(once.length, 1);
  assert.deepEqual(applyRules(once, [rule]), once);
  assert.ok(isApplied(once, rule));
  const edited = applyRules(once, [{ ...rule, value: 10, level: 'critical' }]);
  assert.equal(edited.length, 2);
  assert.equal(new Set(edited.map(r => r.id)).size, 2);
  assert.match(edited[1].id, /10-critical$/);
});

test('one bad edit stops the whole apply', () => {
  const [rule] = checkSuggestions([good], ruleQuestions(spec)).rules;
  assert.throws(() => applyRules([], [rule, { ...rule, value: NaN }]), /needs a number/);
  assert.throws(() => applyRules([], [{ ...rule, message: ' ' }]), /needs a message/);
});
