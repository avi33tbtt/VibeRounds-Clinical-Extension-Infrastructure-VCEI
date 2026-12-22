// Writes the DM2 Case app files from the DM2 form. Then run python3 scripts/build-dm2.py for the manifest.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { exportCase } from '../app/export-case.js';

const dir = 'packages/dm2-monitoring';
const { pathway, profile, skipped } = exportCase(JSON.parse(readFileSync(`${dir}/questionnaire.json`)),
  { key: 'vcei-dm2', title: 'Type 2 diabetes (VCEI draft)', snomed: '44054006', icd10: 'E11', terms: ['diabetes', 't2dm', 'dm2', 'type 2 diabetes'] });
mkdirSync(`${dir}/case`, { recursive: true });
for (const [name, value] of [['pathway', pathway], ['profile', profile]]) writeFileSync(`${dir}/case/${name}.json`, `${JSON.stringify(value, null, 2)}\n`);
for (const s of skipped) console.log(`Not exported: ${s.text} (${s.why})`);
