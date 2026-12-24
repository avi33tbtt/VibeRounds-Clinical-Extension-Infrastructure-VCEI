# Marketplace and analytics fit

## Marketplace and analytics fit

Seen in the current repos:

- Marketplace format is `vibe-market-fhir/1`: `fhir/manifest.json` holds sha256 and size for every file, and `scripts/check.js` rejects unlisted files. `catalog.json` is the browsable list; `index.json` must stay.
- Apps install case pathways and profiles, and cohort modules and rule packs. Both can also install, view and download form packages; **neither fills them in or runs their rules** (EMR developers do that; see [SDC handoff](08-sdc-handoff.md)). The [Contextual EMR](11-emr-forms.md) will use its own format.
- A new disease using existing analytic types is content only. **A new analytic type needs an app change.**

So:

1. Studio may only generate analytics the apps already support. It reads that list from a small registry and reports the rest as "not available yet".
2. Add `fhir/forms/<package>/` to the Marketplace. Test that both apps still sync with it present.
3. Analytics on form data work when answers are extracted to Observations. Question-level analytics (completion, adherence) need new analytic types.
4. Publishing is a **pull request** with the user's own fine-grained token, never a direct push to `main`. CI checks schema, codes, manifest and tests.
5. Apps check checksums but not signatures. Publisher signing is needed before third parties publish.

## Connected analytics (`links`)

The package manifest may name the analytics that go with the form:
`"links": { "case": { "pathway": key, "profile": key }, "cohort": { "module": key } }`.
Publishing puts the files where the apps already install them (`fhir/case/pathways|profiles/<key>.json`,
`fhir/cohort/modules/<key>.json`, `.../rules/<key>.rules.json`). `fhir/forms/<id>/` holds only the form, rules and
manifest; `links` stays in that manifest, and apps that do not know it ignore it.
