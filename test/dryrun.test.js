import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { dryRun } from '../app/dryrun.js';
import { evaluate } from '../app/vendor/fhirpath.js';
import { parseFile } from '../app/import.js';

const dir = 'packages/dm2-monitoring';
test('dry-run results match the fixture, with the same engine the browser uses', () => {
  const { resources } = parseFile('patients.ndjson', readFileSync(`${dir}/tests/patients.ndjson`, 'utf8'));
  const rows = dryRun(JSON.parse(readFileSync(`${dir}/rules.json`)), resources, evaluate);
  const got = Object.fromEntries(rows.map(({ id, fired, clear, noData, unitDiffers, notANumber }) => [id, { fired, clear, noData, unitDiffers, notANumber }]));
  const sorted = o => JSON.parse(JSON.stringify(o, (k, v) => Array.isArray(v) ? [...v].sort() : v));
  assert.deepStrictEqual(sorted(got), sorted(JSON.parse(readFileSync(`${dir}/tests/expected.json`))));
});
