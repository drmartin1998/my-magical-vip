---
name: to-tickets
description: "Stage 4 of the hybrid feature flow. Breaks a spec and features/*.feature scenarios into tracer-bullet vertical-slice GitHub issues with native sub-issues, blocking edges, acceptance criteria checkboxes, and ready-for-agent."
---

# To Tickets

This is **Stage 4** of the hybrid flow defined in `AGENTS.md` Rule 1. Break the spec into **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it and referencing the relevant Gherkin scenario under `features/<area>/<name>.feature`.

Read `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md` for GitHub Issues and label conventions. Ticket status transitions are owned by `.agents/skills/ticket-status/SKILL.md`; this skill only publishes tickets.

## Process

1. **Gather context**: use what is already in the conversation and fetch the spec issue (`gh issue view <n> --comments`) plus the updated `.feature` file in `features/`.
2. **Explore the codebase** (if not already done) using `CONTEXT.md` vocabulary and respecting `docs/adr/`. Look for prefactoring opportunities — "make the change easy, then make the easy change."
3. **Draft vertical slices**:
   - Each slice cuts a narrow, complete path through every layer (Prisma schema, Route Handler / Server Component, UI, tests) — vertical, not horizontal.
   - A completed slice is demoable or verifiable on its own and fits in a single fresh context window.
   - Schedule prefactoring first and declare blocking edges between dependent tickets.
   - **Wide refactors** are the exception: sequence as expand → migrate batches → contract.
4. **Quiz the user**: present the breakdown (title / blocked-by / Gherkin scenario / what it delivers) and iterate until approved.
5. **Publish** to **this repository's GitHub Issues** in dependency order (blockers first) with the `ready-for-agent` label. Do not close or modify the parent spec issue.

## Publishing conventions

**Link each ticket to its parent as a native sub-issue** (not just prose):

```bash
gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues \
  -F sub_issue_id=<child-db-id>
```

`<child-db-id>` is the child's numeric database ID (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`), not its `#number`.

**Declare blocking edges as native dependencies:**

```bash
gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by \
  -F issue_id=<blocker-db-id>
```

Mirror with a `Blocked by: #<n>` line at the top of the body; the native edge is the live gate (`issue_dependencies_summary.blocked_by`).

**Do not apply a `status:*` label.** Publish with `ready-for-agent` only; `/implement` applies `status:in-progress` at claim time via `scripts/ticket-status.mjs`.

**Write acceptance criteria as a checkbox list** referencing the Gherkin scenario:

```markdown
## Acceptance criteria

- [ ] <observable behavior> (`features/<area>/<name>.feature` — Scenario: <name>)
```

## Gate

When finished, **stop and wait for explicit user approval** before moving to `/implement`.
