# Form Engine

## Form Engine (separate repo)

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
