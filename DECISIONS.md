# Decisions

Defaults are **proposed**, not accepted, until the owner confirms. Record accepted ones under "Accepted" with a date.

| Question | Proposed default |
|---|---|
| FHIR version | R4 (4.0.1) |
| First setting | Adult outpatient type 2 diabetes |
| Units | Choose per context card (mg/dL or mmol/L) |
| Renderer | Trial both, pick in P0 |
| Who reviews clinical content | Named clinician before anything leaves `draft` |
| Form Engine repo name | `VibeRounds-Form-Engine` |

## Accepted

- 2026-12-22 Renderer: **LHC-Forms 44.3.2** (chosen in P0.5; owner may override). Both it and Smart Forms 1.6.0 rendered the DM2 form and calculated BMI (80 kg, 170 cm = 27.7) in headless Chromium. LHC-Forms is a web component with no build step, which suits a static app and embedding in an EMR; Smart Forms needs React. Load `assets/lib/zone.min.js` before `lhc-forms.js`. Keep its licence file (includes LOINC terms) with any copy.
