---
name: to-gherkin
description: "Stage 3 of the hybrid feature flow. Derives or updates declarative Gherkin .feature files under features/<area>/<name>.feature from a spec, one Scenario per user story. Hard gate before /to-tickets and /implement."
---

# To Gherkin

This is **Stage 3** of the hybrid flow defined in `AGENTS.md` Rule 1 and is a **hard gate**: `/implement` refuses to start without an up-to-date `.feature` file.

## Output

- File: `features/<area>/<name>.feature` using kebab-case directory and file names (for example, `features/booking/date-selection.feature`, `features/capacity/waiting-list.feature`, `features/admin/admin-portal.feature`, `features/content/homepage.feature`).
- Prefer updating an existing `.feature` file when the behavior belongs to an established area rather than creating duplicates.
- At least one independently verifiable `Scenario:` (or `Scenario Outline:`) with `Given` / `When` / `Then` per user story.

## Process

1. Gather the spec: the GitHub issue body from `/to-spec` plus any existing `.feature` file covering the same area under `features/`.
2. Use the project's domain glossary (`CONTEXT.md`) vocabulary and respect ADRs in the touched area.
3. Write declarative Gherkin describing observable business behavior and stakeholder-verifiable outcomes — never CSS selectors, component names, or internal API details.
4. Update in place when a `.feature` file already exists: add scenarios for new stories, revise steps for changed behavior, and remove scenarios that no longer match the product rather than layering contradictory cases on top.
5. Order scenarios by story priority; use `Rule` for distinct business constraints and `Background` only for shared context that materially improves readability.
6. Write the file, then report the `.feature` path, scenario list, and any ambiguities the spec left open to resolve before `/to-tickets`.

## Format

```gherkin
Feature: <feature name>

  Scenario: <business outcome per user story>
    Given <precondition>
    When <observable action>
    Then <observable outcome>
```

## Gate

When finished, **stop and wait for explicit user approval** before moving to `/to-tickets`.
