import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { exportCohort, jsonText, sha256 } from '../app/export-cohort.js';

const dir = 'packages/dm2-monitoring';
const q = JSON.parse(readFileSync(`${dir}/questionnaire.json`));
const options = { key: 'vcei-dm2', title: 'Type 2 diabetes (VCEI draft)', snomed: '44054006', icd10: 'E11', terms: ['diabetes', 't2dm', 'dm2', 'type 2 diabetes'] };

test('the DM2 cohort files are what the exporter writes, with the pack pinned', async () => {
  const { module, pack } = await exportCohort(q, options);
  assert.equal(jsonText(module), readFileSync(`${dir}/cohort/module.json`, 'utf8'));
  assert.equal(jsonText(pack), readFileSync(`${dir}/cohort/rules.json`, 'utf8'));
  assert.equal(module.rules.checksum, `sha256:${await sha256(readFileSync(`${dir}/cohort/rules.json`))}`);
  assert.deepStrictEqual([pack.status, pack.thresholds, module.analytics], ['demo', {}, ['overview']]);
});
