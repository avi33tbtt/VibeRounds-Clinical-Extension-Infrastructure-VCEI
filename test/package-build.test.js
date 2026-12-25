import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPackage, connectedAnalytics } from '../app/package-build.js';
import { fromContext } from '../app/export-case.js';
import { zip } from '../app/zip.js';
import { DM2_RULES } from '../app/dm2-rules.js';
import { checkPackage } from '../src/package.js';

const q = JSON.parse(readFileSync('packages/dm2-monitoring/questionnaire.json'));
const options = { key: 'vcei-dm2', title: 'Type 2 diabetes', snomed: '44054006', icd10: 'E11' };

test('the unzipped download matches its manifest and holds no patient records', async () => {
  const { files } = await buildPackage({ id: 'vcei-dm2', questionnaire: q, rules: DM2_RULES, options });
  const dir = mkdtempSync(join(tmpdir(), 'vcei-'));
  writeFileSync(join(dir, 'p.zip'), zip(files));
  execFileSync('python3', ['-c', 'import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; z.extractall(sys.argv[2])', join(dir, 'p.zip'), join(dir, 'out')]);
  assert.deepStrictEqual(checkPackage(join(dir, 'out')), []);
  assert.equal(files.length, 7);
  for (const [, text] of files) assert.doesNotMatch(text, /"resourceType": "(Patient|Observation|Condition|Bundle)"/);
});
test('a patient record anywhere in a draft is refused', async () => {
  await assert.rejects(buildPackage({ id: 'x', questionnaire: { ...q, contained: [{ resourceType: 'Patient' }] } }), /cannot be packaged/);
});

test('a chosen title and parts reach the files and the preview', async () => {
  const lab = { linkId: 'q1', text: 'HbA1c', type: 'decimal', code: [{ system: 'http://loinc.org', code: '4548-4' }],
    extension: [{ url: 'http://hl7.org/fhir/StructureDefinition/questionnaire-unit', valueCoding: { code: '%' } }] };
  const form = { resourceType: 'Questionnaire', status: 'draft', item: [lab, { linkId: 'q2', text: 'Smoker', type: 'boolean' }] };
  const options = fromContext({ title: 'Type 2 diabetes', codes: [{ system: 'http://snomed.info/sct', code: '44054006' }] }, 'Monitoring');
  const connected = { case: ['lab-trends'], caseTitle: ' My case view ', cohortTitle: 'My cohort view' };
  const { files } = await buildPackage({ id: options.key, questionnaire: form, options, connected });
  const json = path => JSON.parse(files.find(f => f[0] === path)[1]);
  assert.equal(json('case/pathway.json').title, 'My case view');
  assert.equal(json('case/profile.json').title, 'My case view');
  assert.equal(json('cohort/module.json').title, 'My cohort view');
  const made = await connectedAnalytics('case', form, options, connected);
  assert.deepEqual(made.pathway, json('case/pathway.json'));
  assert.deepEqual(made.pathway.layout.map(p => p.title), ['Latest values', 'Labs and vitals']);
  assert.deepEqual(made.skipped, [{ text: 'Smoker', why: 'no LOINC code' }]);
  // A blank title falls back to the drafted one.
  assert.equal((await connectedAnalytics('cohort', form, options, { cohortTitle: '  ' })).module.title, 'Type 2 diabetes: Monitoring');
});
