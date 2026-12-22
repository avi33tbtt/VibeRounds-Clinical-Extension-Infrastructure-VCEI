# Context types and gradual exploration

## Context types

| Context | Example | What changes | Order |
|---|---|---|---|
| Disease | Type 2 diabetes | Base case | 1 |
| Multimorbidity | DM2 + HTN + CKD | Merge duplicate items, resolve conflicting targets, show the conflict | 2 |
| Medicine / treatment | Metformin, insulin | Monitoring, contraindications, adverse effects | 3 |
| Current active medicines | Patient medication list | Same, plus interactions | 4 |
| Whole patient FHIR data | A Bundle | Rank problems, then propose forms for the top ones | 5 |

Merge rules for multimorbidity: one item per code; where targets differ, keep both with their sources and ask the user. Never pick silently.

## Gradual exploration

The LLM generates one level at a time, only when the user opens it.

1. **Context card**: codes, synonyms, assumptions (adult/child, inpatient/outpatient, country, units).
2. **Map**: suggested EMR forms, PHR forms, case analytics, cohort analytics. Names and reasons only.
3. **One form**: items with codes, units, ranges.
4. **Behaviour**: skip logic, calculations, alerts, charting.
5. **Analytics** for that form and for the disease.
6. **Review, test, package.**

Diabetes example:

| EMR | PHR |
|---|---|
| Monitoring (HbA1c, glucose, BP, weight) | Home glucose log |
| Complication assessment (kidney, eye, foot, nerve, heart) | Diet and activity |
| Screening | BMI and weight |
| Insulin order set (see [07-safety.md](07-safety.md)) | Sleep, medication adherence, hypoglycaemia symptoms |
