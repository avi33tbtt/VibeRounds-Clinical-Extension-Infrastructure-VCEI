// Says which app analytics can answer a Map suggestion. Keyword rules only, so the same text gives the same answer.
// ready: an app analytic covers it. partial: covers some of it. needs-app-change: nothing runs it yet.
import { REGISTRY } from './analytics-registry.js';

// Disease analytics the apps offer, and the cohort analytics each Marketplace module lists (copied 2026-12-24).
// They run only when that disease is installed and switched on; otherwise the Case app leaves out the whole pathway.
const COMMON = ['overview', 'control', 'treatment', 'monitoring', 'safety', 'complications', 'care_gaps'];
const DISEASES = [
  { key: 'htn', terms: /hypertension|\bhtn\b|high blood pressure/i, cohort: ['overview', 'control', 'treatment', 'monitoring', 'safety', 'followup', 'care_gaps'],
    case: { control: 'htn-bp-control', treatment: 'htn-treatment', safety: 'htn-safety', followup: 'htn-risk-followup', complications: 'htn-risk-followup' } },
  { key: 'dm2', terms: /type 2 diabetes|\bt2dm?\b|\bdm2\b/i, cohort: COMMON,
    case: { control: 'dm2-hba1c-control', treatment: 'dm2-treatment', safety: 'dm2-safety', complications: 'dm2-complications' } },
  { key: 'ckd', terms: /chronic kidney|\bckd\b/i, cohort: COMMON, case: { control: 'ckd-staging' } },
  { key: 'copd', terms: /\bcopd\b|chronic obstructive/i, cohort: COMMON, case: {} },
  { key: 'hf', terms: /heart failure/i, cohort: COMMON, case: {} }
];

const no = missing => ({ status: 'needs-app-change', runsAs: [], missing });
// First rule that fits wins. case / cohort: a generic analytic id, or a slot filled from the disease above.
const RULES = [
  { when: /demograph|disparit|\brace\b|gender|ethnic/i, none: 'No app analytic splits results by demographic group.' },
  { when: /adherence|\bphr\b|patient[- ]reported|home (bp|log)/i, none: 'No app analytic compares patient-reported data with outcomes.' },
  { when: /comorbid|multimorbid/i, case: ['comorbidity-burden'], cohort: ['overlap'], gap: 'It does not measure how other conditions change control.' },
  { when: /care gap|overdue|missed/i, case: ['care-gaps'], cohort: ['care_gaps'] },
  { when: /safety|interaction|adverse|contraindicat/i, case: ['medication-safety', '@safety'], cohort: ['safety'] },
  { when: /medication|drug|agent|therap|treatment|dos(e|ing|age)/i, case: ['medication-history', '@treatment'], cohort: ['treatment'],
    also: /efficacy|effect|response|correlat|relative to/i, gap: 'It does not relate dose changes to the size of the response.' },
  { when: /target|goal|control/i, case: ['@control'], cohort: ['control'],
    also: /time (taken )?to|how long/i, gap: 'It does not measure the time taken to reach target.' },
  { when: /trend|over time|fluctuat|trajectory/i, case: ['lab-trends', '@control'], gap: 'Cohort trends over time are not available.', cohortNone: true },
  { when: /monitor/i, case: ['@followup'], cohort: ['monitoring'] },
  { when: /follow[- ]?up|retention/i, case: ['@followup'], cohort: ['followup'] },
  { when: /complication|organ damage/i, case: ['@complications'], cohort: ['complications'] }
];

// entry: { name, reason } from the Map. scope: 'case' | 'cohort'. context: the confirmed context.
export function matchAnalytic(entry, scope, context = {}) {
  const text = `${entry.name} ${entry.reason ?? ''}`;
  const disease = DISEASES.find(d => d.terms.test([context.title, ...(context.synonyms ?? [])].join(' ')));
  // The name says what is asked; the reason is used only when the name fits no rule.
  const rule = RULES.find(r => r.none && r.when.test(text)) ?? RULES.find(r => r.when.test(entry.name)) ?? RULES.find(r => r.when.test(text));
  if (!rule) return no('No app analytic matches this.');
  if (rule.none) return no(rule.none);
  if (scope === 'cohort' && rule.cohortNone) return no(rule.gap);

  let runsAs;
  if (scope === 'case') {
    const known = new Set(REGISTRY.case.analytics.map(a => a.id));
    runsAs = rule.case.map(id => id.startsWith('@') ? disease?.case[id.slice(1)] : id).filter(id => known.has(id));
  } else runsAs = rule.cohort.filter(id => disease?.cohort.includes(id));
  if (!runsAs.length) return no(disease ? `The ${disease.key} content has no analytic for this.` : 'No disease content covers this condition yet.');

  // A trend is fully covered for one case, so its gap applies to cohorts only.
  const partial = !rule.cohortNone && rule.gap && (!rule.also || rule.also.test(text));
  const needsDisease = scope === 'cohort' || runsAs.some(id => disease && Object.values(disease.case).includes(id));
  return { status: partial ? 'partial' : 'ready', runsAs, ...(partial && { missing: rule.gap }), ...(needsDisease && { requires: disease.key }) };
}
