import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchAnalytic } from '../app/match.js';

const htn = { title: 'Hypertension (essential/primary)' };
const rows = [
  ['case', 'BP Trend Analysis', 'Visualizing blood pressure fluctuations over several visits.', 'ready', ['lab-trends', 'htn-bp-control']],
  ['case', 'Medication Efficacy Correlation', 'Comparing BP drops relative to changes in medication dosage.', 'partial', ['medication-history', 'htn-treatment']],
  ['case', 'Comorbidity Impact Score', 'Analyzing how diabetes or CKD affects BP control.', 'partial', ['comorbidity-burden']],
  ['case', 'Target Goal Attainment', 'Measuring time taken to reach clinical BP targets.', 'partial', ['htn-bp-control']],
  ['cohort', 'BP Control Rate', 'Percentage of the hypertension cohort meeting target BP goals.', 'ready', ['control']],
  ['cohort', 'Medication Prevalence', 'Distribution of first-line vs. second-line agent usage across the cohort.', 'ready', ['treatment']],
  ['cohort', 'Demographic Risk Distribution', 'Analyzing BP control disparities across age, race, and gender.', 'needs-app-change', []],
  ['cohort', 'Adherence Correlation', 'Comparing PHR adherence data with clinical BP outcomes.', 'needs-app-change', []]
];

for (const [scope, name, reason, status, runsAs] of rows) test(`match: ${scope} ${name}`, () => {
  const got = matchAnalytic({ name, reason }, scope, htn);
  assert.equal(got.status, status);
  assert.deepEqual(got.runsAs, runsAs);
  assert.equal(Boolean(got.missing), status !== 'ready');
});

test('match: a disease analytic says which disease must be on', () => {
  assert.equal(matchAnalytic({ name: 'BP Control Rate' }, 'cohort', htn).requires, 'htn');
});

test('match: a condition with no disease content is not claimed as runnable', () => {
  assert.equal(matchAnalytic({ name: 'Control Rate' }, 'cohort', { title: 'Migraine' }).status, 'needs-app-change');
  assert.equal(matchAnalytic({ name: 'Target Goal Attainment' }, 'case', { title: 'Migraine' }).status, 'needs-app-change');
});

test('match: unknown wording is not claimed as runnable', () => {
  assert.equal(matchAnalytic({ name: 'Genomic clustering' }, 'case', htn).status, 'needs-app-change');
});
