# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's GitHub Issues tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning |
| -------------------------- | -------------------- | ------- |
| `needs-triage` | `needs-triage` | Maintainer needs to evaluate this issue |
| `needs-info` | `needs-info` | Waiting on reporter for more information |
| `ready-for-agent` | `ready-for-agent` | Fully specified, ready for an AFK agent |
| `ready-for-human` | `ready-for-human` | Requires human implementation |
| `wontfix` | `wontfix` | Will not be actioned |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

## Status labels (a separate axis)

Triage labels answer _"should this be worked on, and by whom?"_ and are set once. **Status labels** answer _"where is this right now?"_ and change as work progresses. Never mix the two: a ticket keeps its triage label (except `ready-for-agent`, removed at claim time) and gains exactly one status label.

| Label | Meaning | Set by |
| ----- | ------- | ------ |
| `status:in-progress` | Claimed; a branch exists | `/implement` claim |
| `status:in-review` | PR open, review not yet passed | `/code-review` |
| `status:merged` | Merged to `main`, not yet live in production | `/ship` |
| `status:shipped` | Production deployment succeeded | `/ship` |
| `status:blocked` | Blocked by an open dependency or a human decision | any stage |

Rules:

- **Exactly one** status label at a time, or none if the ticket is unclaimed.
- `ready-for-agent` is **removed at claim time** — it means "nobody has started this", so leaving it on a finished ticket is a lie.
- `status:merged` is not `status:shipped`. `main` is not production; a merge can fail to deploy. Only a successful production deployment is `shipped`.
- Transitions are performed by `node scripts/ticket-status.mjs`, owned by `.agents/skills/ticket-status/SKILL.md`. Do not edit these labels by hand.

The full transition table lives in `.agents/skills/ticket-status/SKILL.md`.
