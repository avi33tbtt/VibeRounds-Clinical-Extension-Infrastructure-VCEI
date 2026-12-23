# EMR form export (P10)

For the [Contextual EMR](https://github.com/avi33tbtt/Vibe-Rounds-Contextual-EMR). The format is defined in
its `plan/03-form-format.md`. FHIR SDC export stays as it is, for other developers.

Tasks:

| ID | Task | Done when |
|---|---|---|
| P10.1 | Add the `vcei-form/1` JSON schema to `schema/` | Matches the EMR's copy |
| P10.2 | Export from the Studio draft: fields, contexts, `audience`, rules, skip logic, calculations | DM2 export validates |
| P10.3 | Report anything that cannot be carried over | Nothing is dropped silently |
| P10.4 | Download button | File imports into the EMR |
| P10.5 | Publish by pull request to Marketplace `emr/forms/<id>/` with `emr/manifest.json` | Marketplace CI passes and Case and Cohort sync still works |

Keep these files outside `fhir/`: the Case and Cohort apps refuse form packages with unknown file roles.
