# AGENTS.md — My Magical VIP Coding Harness

This is the mandatory workflow and engineering policy for every AI coding agent in this repository, and the single source of truth for agent behavior. Feature work follows the Matt Pocock skills + Gherkin hybrid flow; the former Constitution's principles live in Rule 3. All repo-local skills live in `.agents/skills/` (harness-agnostic).

## Agent skills and references

- **Issue tracker & ticket lifecycle**: track work in **this repository's own GitHub Issues** (`drmartin1998/my-magical-vip`; `docs/agents/issue-tracker.md`). Triage labels are `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, and `wontfix` (`docs/agents/triage-labels.md`). Ticket states (`status:in-progress`, `status:in-review`, `status:merged`, `status:shipped`, `status:blocked`) are owned solely by `.agents/skills/ticket-status/SKILL.md` (`node scripts/ticket-status.mjs`).
- **Domain memory**: keep one root `CONTEXT.md` and architectural decisions in `docs/adr/` (`docs/agents/domain.md`); create them lazily via `/grill-with-docs` / `/domain-modeling` as terms and decisions resolve.
- **Library & design docs**: use Context7 for version-specific library docs (`docs/agents/context7-mcp.md`) and Figma MCP for design extraction/token sync (`docs/agents/figma-mcp.md`). Verify MCP availability in the active harness before assuming a server is configured.
- **Next.js 16 docs**: before Next.js work, read `node_modules/next/dist/docs/` if present in the installed Next.js version; otherwise consult Context7 for the installed `next` version rather than relying on stale training data.
- **Testing policy**: read `.agents/skills/tests/SKILL.md` before writing or suggesting tests.
- **Worktree runtime**: follow `docs/agents/worktree-runtime.md` before starting a local server or browser test in any worktree.

## Refactor Before Extension

Before adding or changing production code for a **feature**, load and follow `.agents/skills/refactor-before-extension/SKILL.md`. Inspect the nearest owner of the behavior, its direct call sites, and the closest relevant test. Check for duplicated logic or data, an existing helper or component to extend, misplaced responsibility, and parallel implementations to consolidate.

Refactor when it removes meaningful duplication, consolidates competing implementations, or moves behavior into its existing owner. Add directly only when the current code has a distinct responsibility, no reusable owner exists, or a refactor adds complexity or risk without improving ownership or reducing duplication. State which case applies before editing. Keep scope tight — avoid speculative cleanup and unrelated restructuring — and validate with the narrowest relevant check. **Bug fixes are exempt** and follow Rule 0's laziness protocol.

## Rule 0 — Orchestrator Triage: Feature or Bug (FIRST STEP)

Start every coding request by following `.agents/skills/orchestrate/SKILL.md` to classify it as a **feature** or **bug** and state the classification to the user. Ask if unclear. A **bug** is existing behavior contradicting its `.feature` scenario, spec, ADR, or obvious expectation. New or changed intended behavior, or a needed design decision, is a **feature** and follows Rule 1 — never misclassify a feature as a bug to bypass the spec.

For a bug, delegate to a bug-fix sub-agent following `.agents/skills/bug-fix/SKILL.md` instead of Rule 1's stages. Rule 0 and that skill take precedence over conflicting feature guidance (including Refactor Before Extension, Gherkin-first, and the feature pre-flight checklist).

1. **Reproduce locally before any edit**; if reproduction is impossible, report `needs-info`.
2. **Red → Green minimal fix**: write and run a failing test first, make the smallest fix for the immediate bug without refactors or unrelated edits, then show the test passing. Report unrelated issues separately.
3. **Edit existing specs only**: update existing `features/<area>/<name>.feature` scenarios or `docs/adr/` entries in place only when wrong or incomplete. Never create a new `.feature` file, spec, ADR, or `CONTEXT.md` term during a bug fix; if a new spec, `.feature` file, ADR, or design decision is needed, hand back to the orchestrator for the full feature flow.
4. **Track the bug ticket** via `scripts/ticket-status.mjs` (`.agents/skills/ticket-status/SKILL.md`); if no ticket exists, ask the user for one. Include `Closes #<n>` in the PR body (Rule 6).
5. **Independent verification**: the orchestrator must read the diff, independently confirm the new test fails without the fix and passes with it, and run **all Rule 7 quality gates itself** before declaring the bug fixed — never rely solely on the sub-agent's report.

The orchestrator pauses twice: first after independently verifying the fix (present reproduction, red/green test, diff, and gates for user approval); second before `/ship` marks `status:shipped`. A hand-back uses the feature flow and all its stage approvals.

## Feature pre-flight checklist (before ANY feature code)

Verify every item before writing feature code (bugs follow `.agents/skills/bug-fix/SKILL.md`):

1. Hybrid flow followed: `/grill-with-docs` → `/to-spec` → `/to-gherkin` → `/to-tickets` → `/implement` → `/code-review` → `/ship`.
2. An up-to-date `.feature` file exists at `features/<area>/<name>.feature`, and the ticket references the relevant scenario.
3. Runtime readiness follows `docs/agents/worktree-runtime.md`: worktree metadata hydrated (`.env.local`, `.vercel/`, `node_modules`, `lib/generated/prisma`) and an isolated port selected when a server is needed.
4. `npx tsc --noEmit` and `npm run lint` pass with zero errors.
5. The ticket is claimed via `node scripts/ticket-status.mjs claim` and carries `status:in-progress`.

## Rule 1 — Hybrid Flow: Matt Pocock Skills + Gherkin (NON-NEGOTIABLE)

**Write the specification and Gherkin acceptance criteria before any feature code.** Complete these stages in order:

| Stage | Skill | Required output and gate |
|-------|-------|--------------------------|
| 1 | `/grill-with-docs` (`.agents/skills/grill-with-docs/SKILL.md`) | Sharpened idea, root `CONTEXT.md`, any decisions in `docs/adr/`, domain terms resolved |
| 2 | `/to-spec` (`.agents/skills/to-spec/SKILL.md`) | GitHub issue in `drmartin1998/my-magical-vip` with Problem, Solution, User Stories, Decisions (`ready-for-agent`) |
| 3 | `/to-gherkin` (`.agents/skills/to-gherkin/SKILL.md`) | Declarative `features/<area>/<name>.feature`; at least one `Scenario:` (`Given`/`When`/`Then`) per user story |
| 4 | `/to-tickets` (`.agents/skills/to-tickets/SKILL.md`) | Vertical-slice GitHub issues linked as native sub-issues with native blocking edges and checkbox acceptance criteria referencing `features/` scenarios |
| 5 | `/implement` (`.agents/skills/implement/SKILL.md`) | Code + tests satisfying the scenarios; **hard block** if the `.feature` file does not exist or is stale |
| 6 | `/code-review` (`.agents/skills/code-review/SKILL.md`) | Parallel Standards and Spec review of the diff; review passes before merge |
| 7 | `/ship` (`.agents/skills/ship/SKILL.md`) | Verified successful Vercel Production deployment containing the merge commit before marking `status:shipped` |

When modifying existing user-visible behavior, update the matching `features/<area>/<name>.feature` file in place before implementation rather than creating duplicate specs. Gherkin files under `features/` remain the canonical acceptance criteria for shipped behavior.

### Approval after each stage

**Pause for explicit user approval after every stage before advancing.** Present the sharpened idea and glossary/ADR updates after Stage 1, the GitHub spec issue after Stage 2, the `.feature` file after Stage 3, the ticket breakdown after Stage 4, the code and verification results after Stage 5, and the review plus verified quality gates after Stage 6. After Stage 7, present production deployment evidence and **wait for user approval before marking `status:shipped`**. Never chain stages; "continue" or "proceed" advances exactly one stage, then pauses again. Bug approval points are in Rule 0.

### Ticket lifecycle

Every stage reports progress through `.agents/skills/ticket-status/SKILL.md` (`node scripts/ticket-status.mjs`). It alone edits `status:*` labels and the single pinned `<!-- ticket-status -->` Status comment; never edit them by hand. Follow its transition table and `.agents/skills/ship/SKILL.md` for deployment checks.

| Event | Ticket state |
|-------|--------------|
| `/to-tickets` | `ready-for-agent`, no `status:*` label |
| `/implement` or `/bug-fix` claim | Assigned, `status:in-progress`, `ready-for-agent` removed |
| `/code-review` | `status:in-review` |
| Merge to `main` | `status:merged` |
| Any blocker | `status:blocked` |
| Verified production deployment + user approval | `status:shipped` |

A ticket is done only when live in production; a merge alone is `status:merged`. When ticking an acceptance criterion, cite the passing test file or command in `--note`.

## Rule 2 — No Mock Data in Production

Production pages, Server Components, Route Handlers, and data fetchers must use live services: Shopify Storefront/Admin APIs (`lib/shopify.ts`), Neon PostgreSQL via Prisma (`lib/prisma.ts`), Auth0 (`lib/auth0.ts`), and Resend. Never fall back to mock or hardcoded business data on the live site: package/product arrays, fake availability counts, hardcoded blackout dates, `FALLBACK_*` structures, `??` mock fallbacks, or synchronous in-memory lookups replacing API or database calls. On upstream failure, return a proper 404, error response, error UI, or message-bearing empty state; never silently substitute data.

Mock data is permitted exclusively in `*.test.*`, `*.spec.*`, `__tests__/`, MSW handlers, and test setup files. Static informational copy, UI layout constants, and navigation links are allowed when they do not mirror live Shopify or database records.

## Rule 3 — Engineering Principles (Former Constitution)

These seven principles consolidate the repository's former Constitution and core architecture guardrails:

| # | Principle | Requirement |
|---|-----------|-------------|
| I | Behavior First | Every user-visible change is captured in stakeholder-readable declarative Gherkin under `features/<area>/<name>.feature` before implementation |
| II | Server Components First | Fetch data in async RSC by default; place `"use client"` only at interactive leaf components |
| III | API & Auth Security | Keep Shopify tokens, Prisma/Neon connections, and Resend keys strictly server-side (RSC / Route Handlers); keep `/admin` and admin APIs protected via Auth0 (`proxy.ts`, `lib/auth0.ts`) |
| IV | Type-Safe Data Flow | Strict TypeScript (`strict: true`), no unjustified `any`, explicit interfaces and `type` imports, `@/*` path aliases instead of deep relative `../` imports |
| V | Existing Stack Discipline | Build with Next.js 16 App Router, React 19, Tailwind CSS v4, Prisma 7, Shopify GraphQL, `next/image`, and `next/font`; prefer extending existing modules over speculative stack churn |
| VI | Real User Paths & Testing Trophy | Anchor verification to the real booking journey (package selection → date selection → park selection → booking confirmation → checkout, capacity, blackout dates, waiting list, admin) following Integration > Unit > E2E > Static |
| VII | Safe, Incremental Delivery | Favor small, reversible vertical slices with live data and graceful error states (Rule 2); call out operational impacts on blackout dates, capacity rules, waiting list, and admin workflows upfront |

Document any intentional exception in the ticket or spec with justification.

## Rule 4 — Testing (Testing Trophy)

Investment priority: **Integration > Unit > E2E > Static**. Read `.agents/skills/tests/SKILL.md` before writing or suggesting tests. Before writing or running tests, verify `npx tsc --noEmit` and `npm run lint` pass with zero errors.

| Layer | Tool | Scope |
|-------|------|-------|
| Static | `npx tsc --noEmit`, `npm run lint`, `npm run build` | Every line (`build` runs `prisma generate && next build`) |
| Unit | Vitest (`vitest.config.ts`) | Pure logic: date/blackout helpers (`lib/dates.ts`, `lib/blackout.ts`), Booking Properties & webhook helpers (`lib/booking-properties.ts`, `lib/shopify-webhook.ts`), capacity rules (`lib/appointments.ts`), validators, transforms |
| Integration | Vitest + React Testing Library + user-event + MSW | Client Components, Route Handlers (`app/api/*`), Server Components; most tests live here |
| E2E | Playwright (`playwright.config.ts`) | Critical booking, capacity, waiting-list, content, and admin journeys |

Place unit and integration tests in `__tests__/` beside their source (`<module-name>.test.ts` / `.test.tsx`), Vitest setup in `tests/setup/vitest-setup.ts`, and Playwright E2E specs in `tests/*.spec.ts` (excluded by `vitest.config.ts`). Use the module, function, or component name in `describe`, and `"should <expected behavior> when <condition>"` in `it`.

Query in order: `getByRole`/`getByLabelText`, `getByPlaceholderText`, `getByText`, and `getByTestId` only as a last resort. Mock at the network boundary with MSW rather than mocking child components (`vi.mock("./Child")`). Use `render()` (never shallow rendering) and explicit behavioral assertions rather than snapshots or internal state checks. Target behavioral confidence anchored to `features/`, not a 100% coverage number.

## Rule 5 — Dev Server and Worktrees

Follow `docs/agents/worktree-runtime.md` before starting a local server or browser test, and for **every non-primary worktree** (whether created by a human, IDE, or agent). Hydrate ignored runtime files (`.env.local`, `.vercel/`, `node_modules`, `lib/generated/prisma`), use an isolated port (`3100–3199`) for non-primary worktrees, run `vercel dev`, and never reuse port 3000 by assumption or stop another worktree's or user's server.

## Rule 6 — Branching, Commits & Merges

- Never commit directly to `main`. Branch from up-to-date `main` (`git pull --rebase origin main` first).
- Name feature branches `<###>-<short-name>` (for example, `012-date-capacity-indicator`) and bug branches `<###>-fix-<short-name>`.
- Require a pull request targeting `main` and a passing `/code-review` before merging; delete the branch after merge.
- Include `Closes #<n>` in the PR body for every completed ticket so GitHub closes it on merge. Never close a ticket by hand while its PR is open.
- After merge, run `/ship` to verify the Vercel Production deployment. Keep the ticket at `status:merged` until user approval before marking `status:shipped`.

## Rule 7 — Quality Gates (before considering work "done")

Run and verify zero failures:

```bash
npx tsc --noEmit      # TypeScript strict check
npm run lint          # ESLint: 0 errors
npm run build         # prisma generate && next build
npm test              # Vitest unit & integration suite (also enforced by .github/workflows/ci.yml)
npm run test:e2e      # Playwright E2E against a local dev server (for user-visible changes)
```

When modifying the Checkout Webhook (`app/api/checkout/hook`) or Booking Properties (`lib/booking-properties.ts`), also run `npm run verify:shopify-hook` against a local server (zero-write probes by default; `--write-test` is restricted to `localhost` + a distinct `TEST_DATABASE_URL` per `docs/adr/0001-checkout-webhook-verification-and-partial-failure.md`).

## Rule 8 — Server-Side Fetching & Rendering Discipline

When writing or refactoring Next.js 16 Server Components:

1. Never self-fetch internal app API routes via `fetch("/api/...")` or `new URL("/api/...", origin)` from Server Components — call shared server helpers directly (`lib/shopify.ts`, `lib/appointments.ts`, `lib/blackout.ts`, `lib/prisma.ts`, `lib/auth0.ts`).
2. Isolate request-scoped or dynamic reads (Auth0 session, `headers()`, `cookies()`, live database/Shopify reads) cleanly with `<Suspense>` boundaries or explicit dynamic rendering so layouts and static shells stay predictable.
3. Run `npm run build` whenever modifying layouts, routes, data fetching, or Prisma queries to catch build-time prerender or type issues before PR.

## Rule 9 — No Debug UI or console.log in Production Code

Keep production UI and committed code free of temporary debug text, `console.log` statements, or raw state dumps (for example, `console.log(error)` or `<div>DEBUG: {JSON.stringify(state)}</div>`). Remove temporary diagnostics before considering work done or committing. Proper UI error states and deliberate server-side error handling (`console.error` for unexpected failures) are allowed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
