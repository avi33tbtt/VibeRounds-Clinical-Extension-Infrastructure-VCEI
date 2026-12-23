import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import Ajv from 'ajv';
import { toEmrForm } from '../app/export-emr.js';
import { compile, withIds } from '../app/questionnaire.js';
import { DM2_RULES } from '../app/dm2-rules.js';

const json = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const valid = new Ajv({ allErrors: true, allowUnionTypes: true }).compile(await json('../schema/vcei-form-1.schema.json'));
const contexts = [{ system: 'http://snomed.info/sct', code: '44054006' }];
const dm2 = async () => toEmrForm({ questionnaire: await json('../packages/dm2-monitoring/questionnaire.json'), contexts, rules: DM2_RULES });
const fields = form => form.sections.flatMap(s => s.fields);

test('the DM2 export validates, with contexts, rules and the BMI calculation', async () => {
  const { form } = await dm2();
  assert.ok(valid(form), JSON.stringify(valid.errors));
  assert.deepEqual(form.contexts, contexts);
  const by = Object.fromEntries(fields(form).map(f => [f.id, f]));
  assert.deepEqual(by.bmi.calculate, { fn: 'bmi', inputs: { weight: 'weight', height: 'height' } });
  assert.deepEqual(by.fpg.rules.map(r => [r.op, r.value, r.reviewedBy]), [['<', 54, null], ['>=', 250, null]]);
});

test('a Studio draft keeps audience, choices, skip logic and trend charts', () => {
  const spec = withIds({ title: 'Check', groups: [{ title: 'Main', items: [
    { text: 'Smoker', type: 'boolean' }, { text: 'How often', type: 'choice', options: ['daily', 'weekly'] },
    { text: 'Weight', type: 'decimal', unit: 'kg', chart: 'trend' }] }] });
  const questionnaire = compile(spec);
  questionnaire.item[0].item[1].enableWhen = [{ question: 'q1', operator: '=', answerBoolean: true }];
  const { form } = toEmrForm({ questionnaire, id: 'check', audience: 'phr' });
  assert.ok(valid(form), JSON.stringify(valid.errors));
  const [, often, weight] = fields(form);
  assert.deepEqual([often.audience, often.showWhen, often.options[1].value], [['emr', 'phr'], { field: 'q1', op: '=', value: true }, 'weekly']);
  assert.deepEqual([weight.unit, weight.chart], ['kg', 'trend']);
});

test('everything that cannot be carried over is reported', () => {
  const questionnaire = { resourceType: 'Questionnaire', title: 'Odd', purpose: 'x', item: [
    { linkId: 'g1', text: 'Outer', type: 'group', extension: [], item: [
      { linkId: 'g2', text: 'Inner', type: 'group', item: [{ linkId: 'a', text: 'Count', type: 'integer', required: true, code: [{ system: 's', code: '1' }, { system: 's', code: '2' }] }] },
      { linkId: 'b', text: 'Photo', type: 'attachment' },
      { linkId: 'c', text: 'Score', type: 'decimal', extension: [{ url: 'x/sdc-questionnaire-calculatedExpression', valueExpression: { expression: '1 + 1' } }] },
      { linkId: 'd', text: 'Later', type: 'string', enableWhen: [{ question: 'b', operator: 'exists', answerBoolean: true }] },
      { linkId: 'e', text: 'Pick', type: 'choice', answerOption: [{ valueString: 'x', initialSelected: true }] }] },
    { linkId: 'g3', text: 'Empty', type: 'group', item: [] }, { linkId: 'f', text: 'Loose', type: 'string' }] };
  const rules = [{ title: 'No home', code: { system: 's', code: '9' }, unit: '%', op: '>', value: 1, level: 'info', message: 'm' },
    { title: 'Wrong unit', code: { system: 's', code: '1' }, unit: '%', op: '>', value: 1, level: 'info', message: 'm' }];
  const { form, dropped } = toEmrForm({ questionnaire, id: 'odd', rules, contexts: [{ display: 'Some disease' }] });
  assert.ok(valid(form), JSON.stringify(valid.errors));
  assert.deepEqual(fields(form).map(f => f.id), ['a', 'd', 'e', 'f']);
  for (const part of ['"purpose"', 'Some disease', 'Group "Outer": "extension"', 'nested groups', '"required"', 'first of 2 codes',
    '"attachment"', 'only the BMI', 'always shown', 'initialSelected', 'Group "Empty"', 'moved to a', 'No home', 'Wrong unit']) {
    assert.ok(dropped.some(d => d.includes(part)), `${part} is not reported: ${dropped.join(' | ')}`);
  }
});
