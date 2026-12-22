# Idea and projects

## Idea

A **Clinical Intelligence Studio**. The user gives a clinical context. An LLM proposes contextual forms, rules and analytics for it. The user reviews them step by step, then creates, downloads or publishes them.

**Contextual element = FHIR binding + terminology + clinical behaviour (ranges, alerts, charting, importance) + source of the claim.**

## Projects

| Project | Repo | State | Job |
|---|---|---|---|
| Studio (VCEI) | this repo | built (P0 to P7) | Context exploration, LLM authoring, forms and modules, download and publish |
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
