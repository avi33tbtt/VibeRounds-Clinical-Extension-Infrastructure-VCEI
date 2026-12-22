import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { parseFile } from '../app/import.js';
import { patientOf } from '../app/profile.js';
import { validateFhir } from '../src/fhir.js';
import { checkPackage } from '../src/package.js';

const dir = 'packages/dm2-monitoring';
const { resources, skipped } = parseFile('patients.ndjson', readFileSync(`${dir}/tests/patients.ndjson`, 'utf8'));
const expected = JSON.parse(readFileSync(`${dir}/tests/expected.json`));

test('test patients are valid and listed in the manifest', () => {
  assert.equal(skipped, 0);
  for (const r of resources) assert.deepStrictEqual(validateFhir(r), []);
  assert.deepStrictEqual(checkPackage(dir), []);
});
test('they cover normal, warning, critical and missing data', () => {
  const ids = resources.filter(r => r.resourceType === 'Patient').map(patientOf);
  for (const kind of ['normal', 'warning', 'critical', 'missing']) assert.ok(ids.includes(`t-${kind}`), kind);
  for (const row of Object.values(expected)) assert.deepStrictEqual(Object.values(row).flat().sort(), [...ids].sort());
});
