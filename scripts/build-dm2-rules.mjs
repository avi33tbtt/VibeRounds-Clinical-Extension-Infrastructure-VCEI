// Writes the DM2 rule file. Run it, then python3 scripts/build-dm2.py to refresh the manifest.
import { writeFileSync } from 'node:fs';
import { toPlanDefinition } from '../app/rules.js';
import { DM2_RULES } from '../app/dm2-rules.js';

const plan = toPlanDefinition(DM2_RULES, { id: 'dm2-rules', title: 'Type 2 diabetes alerts (demo draft)' });
writeFileSync('packages/dm2-monitoring/rules.json', `${JSON.stringify(plan, null, 1)}\n`);
