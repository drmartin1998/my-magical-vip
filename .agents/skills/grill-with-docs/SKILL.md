---
name: grill-with-docs
description: "Stage 1 of the hybrid feature flow. Interviews the user to sharpen a plan or idea while creating or updating CONTEXT.md and docs/adr/ as domain terms and decisions resolve. Use when starting new feature work."
---

# Grill With Docs

This is **Stage 1** of the hybrid flow defined in `AGENTS.md` Rule 1:

`grill-with-docs → to-spec → to-gherkin → to-tickets → implement → code-review → ship`

## Process

1. Invoke the `grilling` skill on the idea provided (or ask the user what to grill if nothing was given).
2. Invoke the `domain-modeling` skill to capture or update domain vocabulary and decisions as they get resolved during the interview.
3. Read `docs/agents/domain.md` for how to consume and update `CONTEXT.md` and `docs/adr/`.
4. Use the project's existing glossary vocabulary; avoid inventing synonyms. Flag conflicts with existing ADRs explicitly rather than silently overriding them.

## Output

- A sharpened description of the idea/feature.
- Any new or updated glossary terms in `CONTEXT.md`.
- Any new ADRs in `docs/adr/` for decisions made during the interview.

## Gate

Summarize the sharpened idea and any new glossary or ADR terms, then **stop and wait for explicit user approval** before moving to `/to-spec`.
