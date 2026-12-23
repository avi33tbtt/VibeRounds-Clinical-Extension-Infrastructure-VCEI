# Idea and projects

## Idea

A **Clinical Intelligence Studio**. The user gives a clinical context. An LLM proposes contextual forms, rules and analytics for it. The user reviews them step by step, then creates, downloads or publishes them.

**Contextual element = FHIR binding + terminology + clinical behaviour (ranges, alerts, charting, importance) + source of the claim.**

## Projects

| Project | Repo | State | Job |
|---|---|---|---|
| Studio (VCEI) | this repo | built (P0 to P7) | Context exploration, LLM authoring, forms and modules, download and publish |
| Contextual EMR | [Vibe-Rounds-Contextual-EMR](https://github.com/avi33tbtt/Vibe-Rounds-Contextual-EMR) | planned | Own EMR and PHR app; imports `vcei-form/1`, exports FHIR files |
| PHR | [Vibe-Rounds---PHR](https://github.com/avi33tbtt/Vibe-Rounds---PHR) | later | Patient data entry through the EMR patient API |
| CIP | [Vibe-Rounds---CIP](https://github.com/avi33tbtt/Vibe-Rounds---CIP) | later | Chat data entry through the same API |
| Case Analytics | [VibeRounds-Case-Based-Clinical-Analytics-App](https://github.com/avi33tbtt/VibeRounds-Case-Based-Clinical-Analytics-App) | exists | Individual patient intelligence |
| Cohort Analytics | [VibeRounds-Clinical-Analytics-App](https://github.com/avi33tbtt/VibeRounds-Clinical-Analytics-App) | exists | Cohort intelligence |
| Marketplace | [Vibe-Rounds---Marketplace](https://github.com/avi33tbtt/Vibe-Rounds---Marketplace) | exists | Distribution, versioning, validation, installation |

Deleted projects (VCF, VCC-FHIR, EMR) are not dependencies. This is a fresh build.

```
 context -> Studio (browser + OpenRouter) -> package
   |-- FHIR SDC files --> developers implement them in their own EMR
   |-- vcei-form/1 ----> Contextual EMR --> FHIR export --> import into Case / Cohort / Patterns
   |-- Marketplace ----> Case app, Cohort app, Contextual EMR
                         PHR, CIP (later) <--> Contextual EMR
```
