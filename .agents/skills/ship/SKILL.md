---
name: ship
description: "Stage 7 (final) of the hybrid feature flow. Confirms a merged ticket is live in a successful Vercel Production deployment on this repository before marking status:shipped. Use after /code-review and merge."
---

# Ship

This is **Stage 7, the final stage**, of the hybrid flow defined in `AGENTS.md` Rule 1. A ticket is not done when it merges to `main`; it is done only when it is **live in production**.

All status writes go through `scripts/ticket-status.mjs` (`.agents/skills/ticket-status/SKILL.md`) — never edit `status:*` labels or the pinned Status comment by hand.

## Process

1. **Find the merge commit.** Ensure the PR is merged and capture its merge SHA:

   ```bash
   gh pr view <pr> --json number,mergedAt,mergeCommit,state \
     --jq '{number, state, mergedAt, sha: .mergeCommit.oid}'
   ```

   If `mergedAt` is null, stop and report that the PR is not merged. Record `status:merged` if not already set:

   ```bash
   node scripts/ticket-status.mjs merged <issue> --pr <pr>
   ```

2. **Find the newest production deployment** in this repository (match environments starting with `Production` so project-qualified Vercel environments like `Production – my-magical-vip` are never missed):

   ```bash
   gh api "repos/<owner>/<repo>/deployments?per_page=20" \
     --jq '[.[] | select(.environment | startswith("Production"))] | .[0] | {id, sha, environment, created_at}'
   ```

3. **Check that deployment's latest status:**

   ```bash
   gh api "repos/<owner>/<repo>/deployments/<id>/statuses" \
     --jq '.[0] | {state, environment_url, created_at}'
   ```

   - `state: success` → continue.
   - `state: failure` / `error` → run `node scripts/ticket-status.mjs blocked <issue> --reason "<deployment URL>"` and stop.
   - `state: pending` / `in_progress` → wait and re-check; do not guess.

4. **Confirm the merge commit is inside that deployment:**

   ```bash
   gh api "repos/<owner>/<repo>/compare/<merge-sha>...<deployed-sha>" \
     --jq '{status, ahead_by, behind_by}'
   ```

   Shipped requires `status: "ahead"` or `"identical"` **and** `behind_by: 0`. Otherwise the merge is not live in production yet — keep the ticket at `status:merged`.

5. **Pause for explicit user approval.** Present the ticket number, PR, merge SHA, deployed SHA, deployment status, and `environment_url`. Wait for user confirmation before transitioning to `status:shipped`.

6. **Mark shipped** after approval:

   ```bash
   node scripts/ticket-status.mjs shipped <issue> --pr <pr> --url <environment_url>
   ```

## When a ticket fails to deploy

If deployment fails or the merge is reverted before deploying, keep the ticket at `status:merged` or move it to `status:blocked` with the failure link in the trail. Never mark `status:shipped` without verified production deployment evidence.
