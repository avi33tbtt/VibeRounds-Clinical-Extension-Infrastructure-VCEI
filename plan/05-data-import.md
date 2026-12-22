# Data import and exploration

## Data import and exploration (optional)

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
