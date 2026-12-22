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

- 2026-12-23 Default code systems (set by the owner): **LOINC** for lab tests, **RxNorm** for medicines, **SNOMED CT** for everything else. Changeable per browser under Settings. Existing codes are not rewritten.

- 2026-12-22 Target country: **India** (set by the owner).
- 2026-12-22 Renderer: **LHC-Forms 44.3.2** (chosen in P0.5; owner may override). Both it and Smart Forms 1.6.0 rendered the DM2 form and calculated BMI (80 kg, 170 cm = 27.7) in headless Chromium. LHC-Forms is a web component with no build step, which suits a static app and embedding in an EMR; Smart Forms needs React. Load `assets/lib/zone.min.js` before `lhc-forms.js`. Keep its licence file (includes LOINC terms) with any copy.

## Proposed: terminology servers (P2.3, checked 2026-12-22, owner to confirm)

| Codes | Server | Browser access | Terms |
|---|---|---|---|
| LOINC, SNOMED CT | `tx.fhir.org/r4` `CodeSystem/$validate-code` | No login. CORS **not yet confirmed live** | HL7 test server: no SLA, [not supported for production](https://confluence.hl7.org/plugins/viewsource/viewpagesrc.action?pageId=161064960) |
| RxNorm | RxNav REST | CORS yes ([FAQ](https://lhncbc.nlm.nih.gov/RxNav/information/FAQs.html)) | No licence needed; max 20 requests/s per IP ([terms](https://lhncbc.nlm.nih.gov/RxNav/TermsofService.html)) |

- Rejected for now: `fhir.loinc.org` (needs a LOINC login in the browser).
- **SNOMED CT licence (target country: India):** India is a [SNOMED International member](https://www.snomed.org/members/india). Use in India is free but needs an Affiliate Licence, issued through [NRCeS](https://nrces.in/faqs) on MLDS. Get it before SNOMED CT is used beyond prototyping or shipped in a package; other countries need their own check.
- Only the code and system are sent. No answer, or an unsupported system, means **unverified**, never verified.
- Production use needs a licensed or self-hosted server (for example Ontoserver).
- RxNav moves to "RxNorm Tools" in early 2027; recheck the API address then.

## Proposed: publisher signing (P5.4, 2026-12-23, owner to confirm)

Detached ECDSA P-256 signature over each package's `manifest.json`; trusted public keys ship with the apps, not with the Marketplace. Details: [plan/10-signing.md](plan/10-signing.md). Not built; needed before third parties publish.
