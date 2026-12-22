import test from 'node:test';
import assert from 'node:assert';
import fhirpath from 'fhirpath';
import r4 from 'fhirpath/fhir-context/r4/index.js';
import { toPlanDefinition, runRules, expressionFor, evidenceLabel, DRAFT_LABEL } from '../app/rules.js';
import { DM2_RULES } from '../app/dm2-rules.js';
import { validateFhir } from '../src/fhir.js';

const evaluate = (resource, expression) => fhirpath.evaluate(resource, expression, { resource }, r4);
const plan = toPlanDefinition(DM2_RULES, { id: 'dm2', title: 'DM2' });
const obs = (code, value, unit) => ({ resourceType: 'Observation', status: 'final', code: { coding: [{ system: 'http://loinc.org', code }] }, valueQuantity: { value, code: unit } });
const run = (...a) => runRules(plan, obs(...a), evaluate).map(r => `${r.id}:${r.level}:${r.status}`);

test('rules compile to a valid PlanDefinition', () => assert.deepStrictEqual(validateFhir(plan), []));
test('rules run with FHIRPath, with levels and boundaries', () => {
  assert.deepStrictEqual(run('4548-4', 9, '%'), ['hba1c-high:warning:fired']);
  assert.deepStrictEqual(run('4548-4', 8.9, '%'), ['hba1c-high:warning:clear']);
  assert.deepStrictEqual(run('1558-6', 40, 'mg/dL'), ['fpg-low:critical:fired', 'fpg-high:warning:clear']);
});
test('a different unit is reported, not compared', () => assert.deepStrictEqual(run('4548-4', 65, 'mmol/mol'), ['hba1c-high:warning:unit-differs']));
test('a rule without a number is refused', () => assert.throws(() => expressionFor({ id: 'x', op: '>', value: '1 or true' })));

test('a rule without source and reviewer shows as LLM draft', () => {
  assert.equal(evidenceLabel(DM2_RULES[0]), DRAFT_LABEL);
  assert.equal(evidenceLabel({ evidence: { source: 'Protocol A', reviewedBy: ' ' } }), DRAFT_LABEL);
  assert.equal(evidenceLabel({ evidence: { source: null, reviewedBy: 'Dr X' } }), DRAFT_LABEL);
  assert.ok(plan.action.every(a => a.textEquivalent === DRAFT_LABEL));
  const reviewed = toPlanDefinition([{ ...DM2_RULES[0], evidence: { source: 'Protocol A', reviewedBy: 'Dr X' } }], { id: 'r', title: 'R' });
  assert.match(reviewed.action[0].textEquivalent, /Protocol A.*Dr X/);
  assert.deepStrictEqual(validateFhir(reviewed), []);
});
