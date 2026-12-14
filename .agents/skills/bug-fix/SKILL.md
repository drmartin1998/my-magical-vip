---
name: bug-fix
description: "Bug workflow run by the bug-fix sub-agent delegated from orchestrate (AGENTS.md Rule 0). Reproduces locally, writes a failing test, makes the smallest fix, and edits existing specs only. Hands back to the orchestrator if a new spec or ADR is needed."
---

# Bug Fix

The bug-fix sub-agent runs this workflow after the orchestrator classifies a request as a **bug** (`AGENTS.md` Rule 0). It replaces the feature flow (`grill-with-docs` → `ship`) for bugs only.

A bug is existing behavior contradicting an existing spec, `.feature` scenario, ADR, or clear user expectation. If it requires new behavior or a new decision, hand it back (see **Hand-back** below).

## Laziness protocol

Make the smallest possible change that fixes the immediate bug:

- Change the fewest lines and files that make the failing test pass.
- No refactors, renames, cleanup, formatting churn, or "while I'm here" fixes.
- No new abstractions, helpers, dependencies, or configuration.
- Report unrelated issues to the orchestrator without fixing them.
- `AGENTS.md` Rule 2 (no mock data), Rule 8 (server-fetching discipline), and Rule 9 (no debug output) still apply. The `refactor-before-extension` skill does not apply to bug fixes.

## Process

1. **Claim the ticket** if one exists:
   `node scripts/ticket-status.mjs claim <issue> --branch <branch>`.
   If no ticket exists, ask the orchestrator for one; branch name is `<###>-fix-<short-name>`.
2. **Hydrate the runtime** per `docs/agents/worktree-runtime.md` (isolated port, never stop other processes).
3. **Reproduce locally first.** See the bug fail before any edit using the narrowest reproduction (a failing test, script, or isolated dev server/browser). Record exact steps, command, and observed vs. expected output. If impossible to reproduce, stop and report `needs-info`.
4. **Locate the governing spec.** Check the existing `.feature` file in `features/`, `docs/adr/`, and `CONTEXT.md`:
   - Spec already describes the correct behavior → no doc change.
   - Spec is wrong, ambiguous, or incomplete for this case → edit the **existing** `.feature`/ADR in place (smallest edit).
   - A new spec, `.feature` file, or ADR is needed → **Hand-back**.
5. **Red: write the test first.** Add or extend a test that reproduces the broken behavior and fails for the right reason, following `AGENTS.md` Rule 4 and `.agents/skills/tests/SKILL.md`. Run it and confirm it **fails** with the symptom from step 3.
6. **Green: implement the minimal fix** under the laziness protocol.
7. **Verify.** Confirm the new test passes and the original reproduction is gone. Run `npx tsc --noEmit`, `npm run lint`, the relevant test suites, and `npm run build` when layouts, routes, or Prisma queries changed.
8. **Commit** to the fix branch (never `main`). State the bug, root cause, and fix in the commit message.
9. **Report** to the orchestrator using the template below.

## Do not create new artifacts

Never create:

- new ADRs in `docs/adr/`
- new `.feature` files under `features/`
- new `CONTEXT.md` terms, GitHub spec issues, plans, checklists, or other documents

Only edit existing ones in place when the existing text is wrong or incomplete.

## Hand-back to the orchestrator

Stop without writing a fix if the change needs any of:

- a new ADR or a contradiction of an existing ADR
- a new spec, `.feature` file, or user-facing behavior
- a design decision with more than one reasonable answer
- a cross-module change that cannot stay minimal

Report what you found, the reproduction, any failing test, and why it needs the feature flow.

## Report template

```text
Reproduction: <steps/command> -> <observed> (expected <expected>)
Root cause:   <one or two sentences>
Spec touched: <existing file edited, or "none">
Test added:   <path> — failed before fix with: <failure message>
Fix:          <files and lines changed>
Verification: <commands run and results; test passes after fix>
Out of scope: <unrelated issues noticed but not fixed>
```

## Blocked

```bash
node scripts/ticket-status.mjs blocked <issue> --reason "<what is blocking>"
```
