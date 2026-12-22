# Studio design

## Studio design

- **Static browser app** (GitHub Pages), no server.
- **LLM through OpenRouter.** Key, model and settings are entered in the browser and stay there, as in the analytics apps. Default to session-only key storage.
- **No patient data to the LLM by default.** For whole-patient context: de-identify locally, show what will be sent, ask for consent.
- **LLM output is a draft.** It must pass JSON schema and FHIR checks before it is shown as usable.
- **Codes are never trusted from the LLM.** Look up LOINC and SNOMED CT on a terminology server and RxNorm with the RxNav API. Unverified codes are marked and block publishing. Check browser access, usage terms and SNOMED CT licensing for the target country before relying on any server.
- **Do not write a form renderer.** Evaluate [Smart Forms](https://smartforms.csiro.au/docs/) (CSIRO, Apache 2.0) and LHC-Forms (NLM). The Form Engine should use the same one, so preview equals production.

Screens: Settings, Data (optional), Context, Map, Form builder with preview, Rules, Analytics, Test, Package and publish, Library.
