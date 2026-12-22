import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPackage } from '../app/package-build.js';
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
