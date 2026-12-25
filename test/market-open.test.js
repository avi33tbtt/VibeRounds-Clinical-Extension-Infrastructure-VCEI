import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { toSpec, editableRules, lockedActions, packageOpened, contextOf } from '../app/market-open.js';
import { compile } from '../app/questionnaire.js';

const read = name => readFileSync(new URL(`../packages/dm2-monitoring/${name}`, import.meta.url), 'utf8');
function published() {
  const text = { manifest: read('manifest.json'), questionnaire: read('questionnaire.json'), rules: read('rules.json') };
  const manifest = JSON.parse(text.manifest);
  manifest.files = manifest.files.filter(f => ['questionnaire', 'rules'].includes(f.role));
  text.manifest = JSON.stringify(manifest);
  return { base: { manifest, plan: JSON.parse(text.rules), text }, spec: toSpec(JSON.parse(text.questionnaire)) };
}
const file = (made, path) => made.files.find(f => f[0] === path)[1];

test('open then export with no edit keeps every file byte for byte (dm2-monitoring)', async () => {
  const { base, spec } = published();
  const made = await packageOpened(base, structuredClone(spec), editableRules(base.plan));
  assert.deepStrictEqual(made.files.map(f => f[0]), ['questionnaire.json', 'rules.json', 'manifest.json']);
  for (const [path, text] of made.files) assert.strictEqual(text, base.text[path.replace('.json', '')], path);
  assert.deepStrictEqual(made.manifest, base.manifest);
  assert.strictEqual(editableRules(base.plan).length, base.plan.action.length);
});

test('an edit changes only that field; id, version, links and calculations stay', async () => {
  const { base, spec } = published();
  const bmi = spec.groups.flatMap(g => g.items).find(x => x.id === 'bmi');
  bmi.text = 'BMI';
  const rules = editableRules(base.plan);
  rules[0].value = 50;
  const made = await packageOpened(base, spec, rules);
  const q = JSON.parse(file(made, 'questionnaire.json')), want = JSON.parse(base.text.questionnaire);
  want.item.flatMap(g => g.item).find(x => x.linkId === 'bmi').text = 'BMI';
  assert.deepStrictEqual(q, want);
  const plan = JSON.parse(file(made, 'rules.json'));
  assert.match(plan.action[0].condition[0].expression.expression, /< 50$/);
  assert.deepStrictEqual(plan.action.slice(1), base.plan.action.slice(1));
  assert.deepStrictEqual([made.manifest.id, made.manifest.version, made.manifest.links], [base.manifest.id, base.manifest.version, base.manifest.links]);
});

test('what Studio cannot edit is kept, and any edit goes back to draft', async () => {
  const action = { id: 'odd', title: 'Odd', condition: [{ expression: { expression: 'true' } }] };
  const questionnaire = { resourceType: 'Questionnaire', status: 'reviewed', title: 'T', item: [
    { linkId: 'note', type: 'display', text: 'Read me' },
    { linkId: 'q7', type: 'choice', text: 'Pick', answerOption: [{ valueCoding: { code: 'a' } }] }] };
  const spec = toSpec(questionnaire);
  assert.strictEqual(spec.next, 7);
  assert.strictEqual(compile(spec), questionnaire);
  spec.title = 'U';
  assert.deepStrictEqual(compile(spec), { ...questionnaire, title: 'U', status: 'draft' });
  assert.deepStrictEqual(lockedActions({ action: [action] }), [action]);
  const base = { manifest: { id: 'x', version: '1.0.0', files: [{ path: 'rules.json', role: 'rules' }] }, plan: { id: 'x-rules', title: 'R', action: [action] }, text: { rules: JSON.stringify({ id: 'x-rules', title: 'R', action: [action] }) } };
  const made = await packageOpened(base, spec, []);
  assert.deepStrictEqual(JSON.parse(file(made, 'rules.json')).action, [action]);
});

test('context comes from the linked module, unconfirmed', () => {
  const made = contextOf({ module: { title: 'DM2', condition: { codes: [{ system: 'SNOMED', code: '44054006' }], terms: ['diabetes'] } } }, 'F');
  assert.deepStrictEqual([made.title, made.confirmed, made.codes[0].code], ['DM2', false, '44054006']);
  assert.strictEqual(contextOf(undefined, 'F'), undefined);
});
