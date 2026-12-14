---
name: code-review
description: "Stage 6 of the hybrid feature flow. Reviews the current diff in parallel along two axes: Standards (AGENTS.md rules) and Spec (originating GitHub issue and features/*.feature scenarios). Use after /implement."
---

# Code Review

This is **Stage 6** of the hybrid flow defined in `AGENTS.md` Rule 1. It is the gate before merge; `/ship` (Stage 7) closes the loop after production deployment.

## Process

1. **Open the PR** targeting `main` if one does not exist yet, with `Closes #<issue>` in the PR body so GitHub closes the ticket on merge. Move the ticket to review:

   ```bash
   node scripts/ticket-status.mjs review <issue> --pr <pr>
   ```

2. Run the `code-review` review (read-only) against the diff since the merge base (`git diff main...HEAD`) along two axes in parallel:

   - **Standards**: compliance with `AGENTS.md` Rules 2, 3, 4, 5, 6, 7, 8, and 9, plus `.agents/skills/tests/SKILL.md`.
   - **Spec**: compliance with the originating GitHub issue/spec and every referenced Gherkin scenario under `features/<area>/<name>.feature`.

   Report both axes side by side along with verified Rule 7 quality gate results.

3. **Record the verdict** in the ticket's pinned Status trail:

   ```bash
   node scripts/ticket-status.mjs review <issue> --pr <pr> \
     --note "review passed"          # or: --note "changes requested: <summary>"
   ```

   If review flags issues, fix them and re-run review before recording a pass.

## Gate

Present the review findings and verified quality gates, then **stop and wait for explicit user approval** before merging and handing off to `/ship`.
