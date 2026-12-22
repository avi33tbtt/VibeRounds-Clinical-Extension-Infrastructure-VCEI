// Writes the DM2 Cohort app files from the DM2 form. Then run python3 scripts/build-dm2.py for the manifest.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { exportCohort, jsonText } from '../app/export-cohort.js';

const dir = 'packages/dm2-monitoring';
const { module, pack, skipped } = await exportCohort(JSON.parse(readFileSync(`${dir}/questionnaire.json`)),
  { key: 'vcei-dm2', title: 'Type 2 diabetes (VCEI draft)', snomed: '44054006', icd10: 'E11', terms: ['diabetes', 't2dm', 'dm2', 'type 2 diabetes'] });
mkdirSync(`${dir}/cohort`, { recursive: true });
writeFileSync(`${dir}/cohort/module.json`, jsonText(module));
writeFileSync(`${dir}/cohort/rules.json`, jsonText(pack));
for (const s of skipped) console.log(`Not exported: ${s.text} (${s.why})`);
