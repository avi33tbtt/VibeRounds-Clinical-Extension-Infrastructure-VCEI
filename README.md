# VibeRounds Clinical Extension Infrastructure (VCEI)

Clinical Intelligence Studio: clinical context to FHIR forms, rules and analytics modules.

- [Plan](PLAN.md)
- [How to work a task](AGENT.md)
- [Status](tracker/STATUS.md)

## Layout

| Folder | Holds |
|---|---|
| `app/` | Static Studio app |
| `schema/` | JSON schemas |
| `packages/` | Contextual packages (FHIR files) |
| `src/` | Shared code used by app and tests |
| `test/` | Tests (`npm test`, Node 20+) |

## Run and deploy

Local: `npm ci && npm start`, then open http://localhost:3000.

Render: New > Blueprint and pick this repo (`render.yaml`), or a Web Service with build `npm ci` and start `npm start`. No environment secrets are needed; each user enters their OpenRouter key in the browser.
