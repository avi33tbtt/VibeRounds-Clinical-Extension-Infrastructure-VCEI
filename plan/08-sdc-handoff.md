# Using packages in your own EMR (FHIR SDC)

VCEI does not ship a form engine. Developers download a package and implement it in their EMR or PHR.

| Package file | What the EMR must do |
|---|---|
| `questionnaire.json` | Render it with an [SDC](https://hl7.org/fhir/uv/sdc/) renderer and save a `QuestionnaireResponse` |
| Observation extraction marks | Turn answers into Observations (`$extract`) |
| `rules.json` | Evaluate the `PlanDefinition` FHIRPath conditions; SDC alone does not do this |
| `manifest.json` | Check file sizes and sha256 before use |
| `tests/` (in this repo) | Compare results with the expected ones |

The adopter also owns: pre-filling from old records, local code mapping, versioning of old responses,
alert load, and clinical review. Packages are drafts, not clinically reviewed.
