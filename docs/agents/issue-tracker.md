# Issue tracker: GitHub

Issues and specs for this repo live in **this repository's own GitHub Issues** (`drmartin1998/my-magical-vip`, inferred from `git remote -v`). Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --comments`, filtering comments by `jq` and also fetching labels.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --comments` and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh pr list --state open --json number,title,body,labels,author,authorAssociation,comments` then keep only `authorAssociation` of `CONTRIBUTOR`, `FIRST_TIME_CONTRIBUTOR`, or `NONE` (drop `OWNER`/`MEMBER`/`COLLABORATOR`).
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue in this repository.

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --comments`.

## Ticket lifecycle

A ticket's progress is reported on two surfaces, and they must not be confused:

- **Durable contract** — the issue **body**: acceptance criteria (a checkbox list), Gherkin scenario references, blocking edges. Written once by `/to-tickets`; afterwards only the checkboxes change.
- **Volatile trail** — **one pinned Status comment**, rewritten in place. It carries the current status, stage, branch, PR, deploy URL, and an append-only trail of events.

The Status comment is found by a `<!-- ticket-status -->` marker on its first line, never by position, so it survives edits and reordering.

All transitions go through `node scripts/ticket-status.mjs`, owned by `.agents/skills/ticket-status/SKILL.md`:

```bash
node scripts/ticket-status.mjs claim     <issue> --branch <branch>
node scripts/ticket-status.mjs criterion <issue> --index <n> --note "<evidence>"
node scripts/ticket-status.mjs review    <issue> --pr <n>
node scripts/ticket-status.mjs merged    <issue> --pr <n>
node scripts/ticket-status.mjs shipped   <issue> --url <environment_url>
node scripts/ticket-status.mjs blocked   <issue> --reason "<what>"
node scripts/ticket-status.mjs unblock   <issue>
node scripts/ticket-status.mjs show      <issue>
```

Read a ticket's live state with:

```bash
gh issue view <n> --json number,title,labels,assignees \
  --jq '"#\(.number) \(.title)\nlabels: \([.labels[].name] | join(", "))"'
gh api repos/<owner>/<repo>/issues/<n> \
  --jq '{sub_issues_summary, issue_dependencies_summary}'
```

`gh issue view --json` does **not** expose `subIssuesSummary`; use the REST endpoint above for sub-issue rollup and dependency counts.

## Production deployment signal

`status:shipped` requires a **successful production deployment**, not a merge. Detect it from the deployments API:

```bash
# newest production deployment — match environments starting with "Production"
gh api "repos/<owner>/<repo>/deployments?per_page=20" \
  --jq '[.[] | select(.environment | startswith("Production"))] | .[0] | {id, sha, environment, created_at}'

# its status
gh api "repos/<owner>/<repo>/deployments/<id>/statuses" \
  --jq '.[0] | {state, environment_url}'

# is the merge commit actually in that deployment?
gh api "repos/<owner>/<repo>/compare/<merge-sha>...<deployed-sha>" \
  --jq '{status, ahead_by, behind_by}'
```

Matching by `Production` prefix catches both `Production` and project-qualified Vercel environments (`Production – my-magical-vip`). Shipped requires status `success` **and** the compare to report `status: "ahead"` or `"identical"` with `behind_by: 0`. See `.agents/skills/ship/SKILL.md`.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. `gh issue create --label wayfinder:map`.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue (`gh api` on the sub-issues endpoint). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric **database id** (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`, _not_ the `#number` or `node_id`). GitHub reports `issue_dependencies_summary.blocked_by` (open blockers only, the live gate). Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Frontier query**: list the map's open children (`gh issue list --state open`, scoped to the map's sub-issues / task list), drop any with an open blocker (`issue_dependencies_summary.blocked_by > 0`, or an open issue in the `Blocked by` line) or an assignee; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a context pointer (gist + link) to the map's Decisions-so-far.
