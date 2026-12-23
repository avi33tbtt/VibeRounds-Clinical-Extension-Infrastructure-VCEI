# Contextual element and output package

## Contextual element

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

## Output package

| Need | FHIR artefact |
|---|---|
| Form, skip logic, calculated fields | `Questionnaire` following [SDC](https://hl7.org/fhir/uv/sdc/) 4.0.0 (R4) |
| Show old data in a form | SDC `$populate` expressions |
| Save new data as records | SDC `$extract` (start with observation-based) |
| Value lists | `ValueSet`, `ConceptMap` |
| Alerts and recommendations | `PlanDefinition` + FHIRPath conditions; CQL later if needed |
| Live decision support in an EMR | CDS Hooks service, hosted by the adopting EMR (a static page cannot host one) |
| Case analytics | Marketplace `fhir/case/` pathway and profile |
| Cohort analytics | Marketplace `fhir/cohort/modules/` module and rule pack |
| Tests | Synthetic patients and expected results |

A `Questionnaire` alone does not carry all alerts, and many EMRs do not support SDC natively. That is why the package has separate rules. See [SDC handoff](08-sdc-handoff.md).
