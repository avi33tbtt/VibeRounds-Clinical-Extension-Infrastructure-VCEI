# VibeRounds Clinical Extension Infrastructure (VCEI): Plan

**Status: plan only. Nothing is built yet. Prototype, synthetic data only, not for clinical use.**
Date: 2026-12-22

## 1. Idea

A **Clinical Intelligence Studio**. The user gives a clinical context. An LLM proposes contextual forms, rules and analytics for it. The user reviews them step by step, then creates, downloads or publishes them.

**Contextual element = FHIR binding + terminology + clinical behaviour (ranges, alerts, charting, importance) + source of the claim.**

## 2. Projects

| Project | Repo | State | Job |
|---|---|---|---|
| Studio (VCEI) | this repo | to build | Context exploration, LLM authoring, forms and modules, download and publish |
| Form Engine | new repo (name to decide) | to build | Open source add-on: any FHIR SDC package works in an EMR/PHR, for old and new patients |
| CIP | new repo | to build, later | Chat apps to EMR/PHR, conversational data entry |
| Case Analytics | [VibeRounds-Case-Based-Clinical-Analytics-App](https://github.com/avi33tbtt/VibeRounds-Case-Based-Clinical-Analytics-App) | exists | Individual patient intelligence |
| Cohort Analytics | [VibeRounds-Clinical-Analytics-App](https://github.com/avi33tbtt/VibeRounds-Clinical-Analytics-App) | exists | Cohort intelligence |
| Marketplace | [Vibe-Rounds---Marketplace](https://github.com/avi33tbtt/Vibe-Rounds---Marketplace) | exists | Distribution, versioning, validation, installation |

Deleted projects (VCF, VCC-FHIR, EMR) are not dependencies. This is a fresh build.

```
 context -> Studio (browser + OpenRouter) -> package
                                               |-- download
                                               |-- Marketplace --> Case app / Cohort app
                                               |               --> Form Engine --> EMR / PHR
                                                                       ^
                                                     chat apps <-> CIP-+
```

## 3. Context types

| Context | Example | What changes | Order |
|---|---|---|---|
| Disease | Type 2 diabetes | Base case | 1 |
| Multimorbidity | DM2 + HTN + CKD | Merge duplicate items, resolve conflicting targets, show the conflict | 2 |
| Medicine / treatment | Metformin, insulin | Monitoring, contraindications, adverse effects | 3 |
| Current active medicines | Patient medication list | Same, plus interactions | 4 |
| Whole patient FHIR data | A Bundle | Rank problems, then propose forms for the top ones | 5 |

Merge rules for multimorbidity: one item per code; where targets differ, keep both with their sources and ask the user. Never pick silently.

## 4. Gradual exploration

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
| Insulin order set (see section 10) | Sleep, medication adherence, hypoglycaemia symptoms |

## 5. Contextual element

Studio's internal record. It compiles to FHIR; it is not a new exchange standard.

```json
{
  "id": "dm2.hba1c",
  "context": { "system": "http://snomed.info/sct", "code": "44054006" },
  "code": { "system": "http://loinc.org", "code": "4548-4", "display": "HbA1c" },
  "fhir": { "resource": "Observation", "type": "decimal", "unit": "%" },
  "audience": ["emr"],
  "importance": "critical",
  "rules": [{ "when": "value >= 9", "level": "warning", "message": "Above demo threshold" }],
  "chart": "trend",
  "evidence": { "source": null, "origin": "llm-draft", "reviewedBy": null },
  "codeVerified": false
}
```

## 6. Output package

| Need | FHIR artefact |
|---|---|
| Form, skip logic, calculated fields | `Questionnaire` following [SDC](https://hl7.org/fhir/uv/sdc/) 4.0.0 (R4) |
| Show old data in a form | SDC `$populate` expressions |
| Save new data as records | SDC `$extract` (start with observation-based) |
| Value lists | `ValueSet`, `ConceptMap` |
| Alerts and recommendations | `PlanDefinition` + FHIRPath conditions; CQL later if needed |
| Live decision support in an EMR | CDS Hooks service, hosted by the Form Engine (a static page cannot host one) |
| Case analytics | Marketplace `fhir/case/` pathway and profile |
| Cohort analytics | Marketplace `fhir/cohort/modules/` module and rule pack |
| Tests | Synthetic patients and expected results |

A `Questionnaire` alone does not carry all alerts, and many EMRs do not support SDC natively. That is why the package has separate rules and why the Form Engine is needed.

## 7. Studio design

- **Static browser app** (GitHub Pages), no server.
- **LLM through OpenRouter.** Key, model and settings are entered in the browser and stay there, as in the analytics apps. Default to session-only key storage.
- **No patient data to the LLM by default.** For whole-patient context: de-identify locally, show what will be sent, ask for consent.
- **LLM output is a draft.** It must pass JSON schema and FHIR checks before it is shown as usable.
- **Codes are never trusted from the LLM.** Look up LOINC and SNOMED CT on a terminology server and RxNorm with the RxNav API. Unverified codes are marked and block publishing. Check browser access, usage terms and SNOMED CT licensing for the target country before relying on any server.
- **Do not write a form renderer.** Evaluate [Smart Forms](https://smartforms.csiro.au/docs/) (CSIRO, Apache 2.0) and LHC-Forms (NLM). The Form Engine should use the same one, so preview equals production.

Screens: Settings, Data (optional), Context, Map, Form builder with preview, Rules, Analytics, Test, Package and publish, Library.

## 8. Data import and exploration (optional)

Purpose: answer **"will this form and these rules work on this data?"** Patient and cohort analytics stay in the Case and Cohort apps. A user can still start from a context with no data.

**Import:** in the browser only, no server. FHIR JSON, NDJSON / JSONL and Synthea CSV, checked before loading, following the Cohort and Case apps' file checks (not their database import). Set and test a size limit. Data is held in memory and cleared on close. Only synthetic, or de-identified, ethically approved and legally permitted data.

| While creating a form | What the data shows |
|---|---|
| Choosing items | Which codes exist, how often, how recently |
| Codes and units | Local codes needing mapping, mixed units, free text where codes are expected |
| Preview | How the form pre-fills for an existing patient, and which fields stay empty |
| Rules | Dry run: how many patients each alert would flag |
| Multimorbidity and medicines | Which conditions and drugs occur together |

Rules:

- **No patient records to the LLM.** Only summaries (codes, units, counts), shown to the user before sending, with small counts hidden. Local code names and free text can hold identifiers, so they are reviewed too.
- **Data does not set clinical limits.** A common value is not an acceptable one. Ranges still need a source and a reviewer.
- **No data in packages.** Imported records are never downloaded or published with a package.
- Mappings made here ship as a `ConceptMap`; each new site must check them against its own codes.

## 9. Marketplace and analytics fit

Seen in the current repos:

- Marketplace format is `vibe-market-fhir/1`: `fhir/manifest.json` holds sha256 and size for every file, and `scripts/check.js` rejects unlisted files. `catalog.json` is the browsable list; `index.json` must stay.
- Apps install case pathways and profiles, and cohort modules and rule packs. **Neither installs forms.**
- A new disease using existing analytic types is content only. **A new analytic type needs an app change.**

So:

1. Studio may only generate analytics the apps already support. It reads that list from a small registry and reports the rest as "not available yet".
2. Add `fhir/forms/<package>/` to the Marketplace. Test that both apps still sync with it present.
3. Analytics on form data work when answers are extracted to Observations. Question-level analytics (completion, adherence) need new analytic types.
4. Publishing is a **pull request** with the user's own fine-grained token, never a direct push to `main`. CI checks schema, codes, manifest and tests.
5. Apps check checksums but not signatures. Publisher signing is needed before third parties publish.

## 10. Safety rules

- Every range, alert and recommendation shows its source or "LLM draft, not reviewed". The LLM's memory is not a source.
- Status flow: `draft -> reviewed -> published`. Review records who and when.
- **Insulin:** ADA strongly discourages sliding scale alone for inpatients. The template is basal / prandial / correction with hypoglycaemia actions. Doses are blank until a clinician or hospital protocol fills them. Studio never calculates a patient dose.
- Alerts have levels (info, warning, critical). Only critical interrupts.
- PHR forms tell the user what to do for dangerous values, using reviewed text only.

## 11. Form Engine (separate repo)

Goal: import a package once; forms work for every patient.

| Function | How |
|---|---|
| Attach to an EMR | SMART on FHIR app launch first; embeddable web component second; adapter for non-FHIR EMRs |
| Old patients | `$populate` from existing records, showing value, date and source |
| New data | Save `QuestionnaireResponse`, then `$extract` to records |
| Local codes | `ConceptMap` mapping screen; list what could not be mapped |
| Alerts | Rules run on open and on save; CDS Hooks where the EMR supports it |
| Versions | Old responses stay tied to the form version that made them |

Limits to plan for: old data appears only if it exists and can be mapped. Some EMRs restrict writes, so test each. Run alerts silently on old patients first, to avoid an alert flood.

## 12. CIP (separate repo, later)

Chat adapter, patient and clinician identity, consent, and audit. Chat text maps to a `QuestionnaireResponse` for the same forms. The person **confirms before anything is saved**. Check each chat app's terms and privacy law before sending health data through it.

## 13. Phases

| # | Work | Done when |
|---|---|---|
| P0 | Repo skeleton, package and element schemas, one hand-made DM2 package | Validates, renders, extracts Observations |
| P1 | Settings, OpenRouter, context card, map | DM2 map generated and schema-valid |
| P2 | Form builder, preview, terminology checks, data import, data profile, pre-fill preview | Unverified codes are flagged and block publish; a synthetic import shows correct code and unit counts and pre-fills the form |
| P3 | Rules, charting, synthetic test patients, alert dry run on imported data | Alerts and flagged counts match expected results |
| P4 | Case and cohort export, download | Both apps install and run the DM2 files |
| P5 | Publish by pull request, `fhir/forms/` in Marketplace | CI passes; a broken package fails |
| P6 | Form Engine MVP against a test FHIR server (e.g. HAPI) | Old data shows, new data is saved |
| P7 | Multimorbidity and medicine context | DM2 + HTN merge shows no duplicates and lists conflicts |
| P8 | Whole-patient context | Consent and de-identification tested |
| P9 | CIP | One chat channel, confirm-before-save |

**First slice:** DM2 monitoring form, end to end through P0 to P4, before adding breadth.

## 14. Decisions needed

| Question | Proposed default |
|---|---|
| FHIR version | R4 (4.0.1) |
| First setting | Adult outpatient type 2 diabetes |
| Units | Choose per context card (mg/dL or mmol/L) |
| Renderer | Trial both, pick in P0 |
| Who reviews clinical content | Named clinician before anything leaves `draft` |
| Form Engine repo name | `VibeRounds-Form-Engine` |
