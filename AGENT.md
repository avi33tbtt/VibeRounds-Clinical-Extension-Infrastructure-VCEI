# How to work a task

Load as little as possible.

1. Read this file and `tracker/STATUS.md`.
2. Open only the current phase file in `tracker/`.
3. Read only the plan files that phase lists. Check `DECISIONS.md` if the task involves a choice.
4. Do **one task**. Open only the code files it needs.
5. Check it against "Done when". Mark `[x]` only if it was really checked; use `[!]` for blocked and say why.
6. Add one line under Notes, update `tracker/STATUS.md`, commit with the task ID (e.g. `P0.1: repo layout`).

Rules: synthetic data only; never commit keys, tokens or patient data; keep each doc file under about 100 lines and split it if it grows. P8 is removed. CIP (P9) is planned and tracked in its own repo.

Prompt to use: "Follow AGENT.md and do the next task."

- Terminology: build on demo codes or codes from the data. The owner adds real files later; keep a loader path for them, never commit them, and never guess a code.
