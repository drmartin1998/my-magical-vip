# Checkout Webhook Verification Safety and Partial-Failure Semantics

Status: accepted

Live agent verification of the Checkout Webhook (`POST /api/checkout/hook`) must never rely on a production dry-run backdoor or mutate production data, and the handler continues to return HTTP `200` when an individual booking write fails inside a multi-day order until webhook idempotency is implemented.

## Considered Options

- **Live verification safety:**
  - *Zero-write signed probes by default + gated `--write-test` mode (chosen):* Production code remains free of test-only bypass headers or flags; default probes prove reachability, secret matching, raw-body HMAC verification (`401`), and payload validation (`400`) with zero database writes, while `--write-test` enforces both a `localhost` target and a `TEST_DATABASE_URL` distinct from `DATABASE_URL`.
  - *Dry-run query/header bypass in the production handler (rejected):* Introduces test-only branches into a security-sensitive webhook route and risks drifting from real execution.
  - *Direct write-and-cleanup against `.env.local` (rejected):* Risks mutating production Neon tables if `.env.local` points at production.
- **Per-booking failure status code:**
  - *Log error, continue remaining dates, return `200` (chosen):* Preserves existing behavior and prevents Shopify retries from duplicating earlier dates that already succeeded.
  - *Return `500` on any failed booking (rejected for now):* Without webhook deduplication, Shopify's at-least-once retry policy would create duplicate Appointments and could falsely trigger automatic Blackout Dates.

## Consequences

- Agents and CI verify Appointment creation and Blackout Date thresholds primarily through Vitest route-handler integration tests against a mocked Prisma boundary, supplemented by zero-write live HTTP probes (or `--write-test` against an isolated test database).
- Future webhook idempotency work should supersede the partial-failure decision here and return `500` on transient database errors once retries are safe.
