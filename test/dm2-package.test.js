import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { checkPackage } from '../src/package.js';
import { validateFhir } from '../src/fhir.js';

const q = JSON.parse(readFileSync('packages/dm2-monitoring/questionnaire.json'));
test('DM2 package matches its manifest', () => assert.deepStrictEqual(checkPackage('packages/dm2-monitoring'), []));
test('DM2 questionnaire is valid FHIR R4', () => assert.deepStrictEqual(validateFhir(q), []));
test('validator rejects broken questionnaires', () => {
  assert.ok(validateFhir({ resourceType: 'Questionnaire' }).length);
  assert.ok(validateFhir({ ...q, bogus: 1 }).length);
});
