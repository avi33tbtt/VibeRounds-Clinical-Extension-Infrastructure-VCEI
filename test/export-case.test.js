import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { exportCase, fromContext } from '../app/export-case.js';
import { REGISTRY } from '../app/analytics-registry.js';
import { checkPackage } from '../src/package.js';

const dir = 'packages/dm2-monitoring';
const read = f => JSON.parse(readFileSync(`${dir}/${f}`));
const q = read('questionnaire.json');
const options = { key: 'vcei-dm2', title: 'Type 2 diabetes (VCEI draft)', snomed: '44054006', icd10: 'E11', terms: ['diabetes', 't2dm', 'dm2', 'type 2 diabetes'] };

test('the DM2 case files are what the exporter writes, and are listed', () => {
  const { pathway, profile, skipped } = exportCase(q, options);
  assert.deepStrictEqual(pathway, read('case/pathway.json'));
  assert.deepStrictEqual(profile, read('case/profile.json'));
  assert.deepStrictEqual(skipped.map(s => s.text), ['Systolic', 'Diastolic']);
  assert.deepStrictEqual(checkPackage(dir), []);
});
test('only available analytics are used, plus the profile review', () => {
  const known = new Set([...REGISTRY.case.analytics.map(a => a.id), 'vcei-dm2-review']);
  assert.ok(read('case/pathway.json').steps.every(s => known.has(s.analytic)));
});
test('a form with nothing exportable, or a context without a code, is refused', () => {
  assert.throws(() => exportCase({ item: [] }, options), /No question/);
  assert.throws(() => exportCase(q, { ...options, snomed: undefined, icd10: undefined }), /SNOMED/);
});
test('options come from the context card', () => {
  const o = fromContext({ title: 'Type 2 diabetes', synonyms: ['T2DM'], codes: [{ system: 'http://snomed.info/sct', code: '44054006' }, { system: 'http://hl7.org/fhir/sid/icd-10', code: 'E11' }] });
  assert.deepStrictEqual([o.key, o.snomed, o.icd10], ['vcei-type-2-diabetes', '44054006', 'E11']);
});
