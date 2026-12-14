---
name: implement
description: "Stage 5 of the hybrid feature flow. Implements a ticket via TDD at pre-agreed seams. Hard-blocked if no Gherkin .feature file exists under features/ for the target behavior. Use after /to-tickets."
---

# Implement

This is **Stage 5** of the hybrid flow defined in `AGENTS.md` Rule 1.

## Gherkin gate

Before writing any code, confirm an up-to-date `.feature` file exists under `features/<area>/<name>.feature` for the ticket being implemented. If it does not exist, **stop** and tell the user to run `/to-gherkin` first.

## Process

1. **Claim the ticket** — the session's first write:

   ```bash
   node scripts/ticket-status.mjs claim <issue> --branch <branch>
   ```

   This removes `ready-for-agent`, sets `status:in-progress`, assigns `@me`, and initializes the pinned Status comment. See `.agents/skills/ticket-status/SKILL.md`.

2. Load `.agents/skills/refactor-before-extension/SKILL.md` and apply it before adding or changing production code: inspect the nearest code owning the behavior, its direct call sites, and the closest relevant test, then record whether to refactor or extend directly.
3. Follow TDD (red-green-refactor) at the seams agreed in the spec, applying `.agents/skills/tests/SKILL.md` and `AGENTS.md` Rule 4 (Testing Trophy).
4. Run `npx tsc --noEmit`, `npm run lint`, and targeted tests regularly; run all Rule 7 quality gates (`npx tsc --noEmit`, `npm run lint`, `npm run build`, unit/integration tests, and Playwright E2E) once at the end.
5. Satisfy every acceptance criterion in the ticket's referenced Gherkin scenario. **Tick each criterion only after its named test or command passes:**

   ```bash
   node scripts/ticket-status.mjs criterion <issue> --index <n> \
     --note "<command or test file>"
   ```

   `--index` counts **unchecked** boxes, so indices shift after each tick — re-read the issue body if unsure.
6. Respect `AGENTS.md` Rule 2 (no mock data in production), Rule 3 (engineering principles), Rule 8 (server-side fetching discipline), and Rule 9 (no debug UI or `console.log`).
7. For UI, route, or booking-journey changes, verify the rendered behavior against a hydrated local `vercel dev` server (following `docs/agents/worktree-runtime.md`) and Playwright tests.
8. Commit to the current feature branch (never `main`) once green.

## Blocked

If a blocker appears (open dependency, unresolvable gate failure, or human decision), record it and stop:

```bash
node scripts/ticket-status.mjs blocked <issue> --reason "<what is blocking>"
```

Clear it once resolved with `node scripts/ticket-status.mjs unblock <issue>`.

## Gate

When finished, present the implementation and verification evidence, then **stop and wait for explicit user approval** before moving to `/code-review`.
