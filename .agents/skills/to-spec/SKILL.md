---
name: to-spec
description: "Stage 2 of the hybrid feature flow. Synthesizes the current conversation into a spec (Problem, Solution, User Stories, Decisions) and publishes it to this repo's GitHub Issues as ready-for-agent. No interview — pure synthesis."
---

# To Spec

This is **Stage 2** of the hybrid flow defined in `AGENTS.md` Rule 1. Synthesize what is already known from the conversation and codebase exploration without running a second interview.

Read `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md` for GitHub Issues and label conventions.

## Process

1. Explore the repo to understand the current codebase state if not already done. Use the domain glossary (`CONTEXT.md`) vocabulary throughout the spec, and respect ADRs in the area being touched.
2. Sketch the seams at which the feature will be tested (prefer existing seams and the highest seam possible; ideally one). Confirm these seams match the user's expectations before writing the spec.
3. Write the spec using the template below and publish it as a GitHub issue in **this repository** (`drmartin1998/my-magical-vip`) with the `ready-for-agent` label.

## Spec template

```markdown
## Problem Statement
The problem the user is facing, from the user's perspective.

## Solution
The solution to the problem, from the user's perspective.

## User Stories
A numbered list, each: "As a <actor>, I want <feature>, so that <benefit>".
Cover all observable aspects of the feature.

## Implementation Decisions
Modules built/modified, interfaces changed, technical clarifications,
architectural decisions, schema changes (Prisma), API contracts (Shopify,
Auth0, Resend, Route Handlers), specific interactions.
Avoid file paths or code snippets that go stale fast, except a small schema,
state-machine, or contract snippet that encodes a decision precisely.

## Testing Decisions
What makes a good test (external behavior only), which modules/layers will be
tested under the Testing Trophy, and prior art for similar tests in the repo.

## Out of Scope
What is explicitly not covered by this spec.

## Further Notes
Operational impacts (blackout dates, capacity limits, waiting list, admin auth)
and anything else relevant.
```

## Gate

Show the created GitHub issue and **stop and wait for explicit user approval** before moving to `/to-gherkin`.
