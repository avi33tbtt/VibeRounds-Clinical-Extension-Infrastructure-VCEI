import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { extractObservations } from '../src/extract.js';
import { validateFhir } from '../src/fhir.js';

const q = JSON.parse(readFileSync('packages/dm2-monitoring/questionnaire.json'));
const response = { resourceType: 'QuestionnaireResponse', id: 'r1', status: 'completed', questionnaire: q.url,
  subject: { reference: 'Patient/synthetic-1' }, authored: '2026-12-22T10:00:00Z',
  item: [{ linkId: 'glycaemia', item: [{ linkId: 'hba1c', answer: [{ valueDecimal: 8.2 }] }, { linkId: 'fpg' }] }] };

test('answers become the expected Observations', () => {
  const got = extractObservations(q, response);
  assert.deepStrictEqual(got, [{ resourceType: 'Observation', status: 'final',
    code: { coding: [{ system: 'http://loinc.org', code: '4548-4' }] },
    subject: { reference: 'Patient/synthetic-1' }, effectiveDateTime: '2026-12-22T10:00:00Z',
    valueQuantity: { value: 8.2, unit: '%', system: 'http://unitsofmeasure.org', code: '%' },
    derivedFrom: [{ reference: 'QuestionnaireResponse/r1' }] }]);
  assert.deepStrictEqual(validateFhir(got[0]), []);
});
test('unfinished responses extract nothing', () => assert.deepStrictEqual(extractObservations(q, { ...response, status: 'in-progress' }), []));
