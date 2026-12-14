---
name: ticket-status
description: "Owns the ticket lifecycle on this repo's GitHub Issues. Transitions status:* labels and rewrites the single pinned Status comment from claim through production deployment via scripts/ticket-status.mjs."
---

# Ticket Status

Single owner of **how a ticket reports its progress** in this repository's GitHub Issues (`drmartin1998/my-magical-vip`). Every other skill delegates state changes here; none edit `status:*` labels or the Status comment directly.

Vocabulary lives in `docs/agents/triage-labels.md`. Tracker commands live in `docs/agents/issue-tracker.md`.

## Two axes, never mixed

| Axis | Labels | Changes |
|------|--------|---------|
| **Triage** | `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix` | Once, when triaged |
| **Status** | `status:in-progress`, `status:in-review`, `status:merged`, `status:shipped`, `status:blocked` | Repeatedly, as work progresses |

A ticket carries **at most one** `status:*` label. `ready-for-agent` is removed automatically at claim time.

## Durable contract vs. volatile trail

- **Durable** (the issue body): acceptance criteria checkboxes, `features/<area>/<name>.feature` scenario references, blocking edges. Written once by `/to-tickets`; only checkboxes change afterwards.
- **Volatile** (one pinned Status comment): current status, stage, branch, PR, deploy URL, and an append-only trail. Rewritten in place using the `<!-- ticket-status -->` first-line marker.

## Transition table

| Event | Detector | Command |
|-------|----------|---------|
| Claim | start of `/implement` or `/bug-fix` | `claim <issue> --branch <branch>` |
| Criterion met | named passing test or command | `criterion <issue> --index <n> --note "<evidence>"` |
| PR opened | `gh pr create` returns PR number | `review <issue> --pr <n>` |
| Review passes | `/code-review` gate | `review <issue> --pr <n> --note "review passed"` |
| Merged | `gh pr view <n> --json mergedAt` non-null | `merged <issue> --pr <n>` |
| Deploy succeeds + approved | `/ship` Vercel Production check | `shipped <issue> --pr <n> --url <environment_url>` |
| Deploy fails or blocked | failure / open blocker / decision needed | `blocked <issue> --reason "<what>"` |
| Blocker cleared | blocker resolved | `unblock <issue>` |

## Usage

```bash
node scripts/ticket-status.mjs claim 12 --branch 12-date-capacity-indicator
node scripts/ticket-status.mjs criterion 12 --index 1 --note "vitest lib/__tests__/appointments.test.ts"
node scripts/ticket-status.mjs review 12 --pr 18
node scripts/ticket-status.mjs merged 12 --pr 18
node scripts/ticket-status.mjs shipped 12 --pr 18 --url https://my-magical-vip.vercel.app
node scripts/ticket-status.mjs blocked 12 --reason "waiting on #11"
node scripts/ticket-status.mjs show 12
```

## Guardrails

- **Never tick a checkbox without named evidence.** Record the passing test file or command in `--note`. Remember `--index` counts **unchecked** boxes.
- **Never mark `shipped` from a merge alone.** `main` is `status:merged`; `status:shipped` requires a verified production deployment via `/ship`.
- **Never close or modify the parent spec issue.** Tickets close via `Closes #<n>` in the PR body.
- **Never invent status labels or edit them by hand.** Always run `node scripts/ticket-status.mjs`.

## Repairing a ticket

If a ticket's status drifts out of sync, run the command matching its true state (`merged`, `shipped`, etc.). The script is idempotent: it updates labels and rewrites the single Status comment without creating duplicates.
