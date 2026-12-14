---
name: orchestrate
description: "Entry point for every coding request. Classifies the work as a feature or a bug, then runs the feature flow or delegates to a bug-fix sub-agent and independently verifies the result. Use at the start of any task."
---

# Orchestrate

The orchestrator talks to the user and **never** trusts sub-agent reports without independent verification.

## 1. Classify: feature or bug

Before any other step, classify the request and tell the user:

| Signal | Class |
|--------|-------|
| New or changed behavior, new UI, new data, a new decision | **Feature** |
| Existing behavior contradicts its spec, `.feature` scenario, or an obvious expectation (error, crash, wrong value, regression) | **Bug** |

If unclear, ask the user. Do not guess.

- **Feature** → follow the hybrid flow in `AGENTS.md` Rule 1 unchanged, including per-stage approval.
- **Bug** → continue below.

## 2. Bug: delegate

Invoke a sub-agent and instruct it to read and follow `.agents/skills/bug-fix/SKILL.md`. Give it the bug report, ticket number if any, and expected behavior. Use one bug-fix sub-agent per independent bug.

## 3. Never trust, always verify

When the sub-agent reports done, independently verify everything yourself:

1. Read the actual diff (`git diff main...HEAD`). Confirm it is the smallest possible fix: no unrelated edits, refactors, or new dependencies, and no new ADR, spec, `.feature`, or `CONTEXT.md` additions (existing ones may be edited in place).
2. **Reproduce the bug on the base state yourself.** Stash or check out the test file against the unfixed code and confirm the new test **fails** for the stated reason.
3. Confirm the new test **passes** with the fix by running it yourself.
4. Re-run the original reproduction and confirm the bug is gone.
5. Run all Rule 7 quality gates yourself (`npx tsc --noEmit`, `npm run lint`, `npm run build`, unit/integration tests, and Playwright E2E when relevant).
6. Check for debug output or `console.log` (Rule 9).

If any check fails, send the failure back to the sub-agent with the evidence, or fix the delegation. Do not report the bug as fixed until every check passes.

## 4. Hand-back handling

If the bug-fix agent hands back because the fix needs a new ADR, a new spec or `.feature` file, or a design decision, run the standard feature flow (`grill-with-docs` → `to-spec` → `to-gherkin` → `to-tickets` → `implement` → `code-review` → `ship`) with per-stage approval. Pass the reproduction and any failing test along as context.

## 5. Finish

Present the verified results to the user (reproduction, failing-then-passing test, diff summary, and gates run by you) and pause for approval. Then follow `/code-review` and `/ship` (Rule 6 and Rule 1 stage 7), pausing again before marking `status:shipped`.
