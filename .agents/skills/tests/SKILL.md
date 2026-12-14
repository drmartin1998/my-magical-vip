---
name: tests
description: "Testing Trophy policy for my-magical-vip: Static (TypeScript/ESLint), Integration (Vitest + React Testing Library + MSW) as the largest investment, Unit (Vitest) for pure logic, and E2E (Playwright) for critical booking journeys. Read before writing or suggesting tests."
---

# Testing (Testing Trophy)

Write tests following Kent C. Dodds' **Testing Trophy**. Investment priority: **Integration > Unit > E2E > Static**.

```text
         /  E2E (Playwright)        <- few tests, critical booking journeys
        /   Integration (RTL + MSW) <- MOST tests live here
       /    Unit (Vitest)           <- pure logic, date/capacity utilities
      /     Static (TS / ESLint)    <- foundation, every line covered
```

## Current repo status vs. target standard

Playwright E2E (`tests/*.spec.ts`, `playwright.config.ts`) is already installed and runs via `npm test`. **Vitest + React Testing Library + MSW** is the target standard for Unit and Integration tests; when adding the first unit or integration test, bootstrap the Vitest configuration below and separate `npm test` (Vitest) from `npm run test:e2e` (Playwright).

## Layers

### 1. Static Analysis (Foundation)

| Tool | Command | Catches |
|------|---------|---------|
| TypeScript | `npx tsc --noEmit` | Type errors, strict null safety, missing props |
| ESLint | `npm run lint` | Next.js rules, React hooks, accessibility, unused imports |
| Production Build | `npm run build` | `prisma generate && next build`, RSC/bundling errors |

**Gate:** `npx tsc --noEmit` and `npm run lint` must pass with zero errors before writing or running tests.

### 2. Unit Tests (Vitest)

Test pure logic with no React rendering and no network calls:

- Date, timezone, and blackout calculations (`lib/dates.ts`, `lib/blackout.ts`)
- Capacity and appointment rules (`lib/appointments.ts`)
- Input validators, parsers, and pure data transforms

**Location:** `__tests__/` co-located beside the source module (`lib/__tests__/blackout.test.ts`).

### 3. Integration Tests (Vitest + React Testing Library + MSW)

Highest confidence-to-effort ratio — most tests should live here:

- Client Components (`components/CalendarDatePicker.tsx`, `components/TripDateModal.tsx`, `components/PackagesGrid.tsx`) with `@testing-library/react` and `@testing-library/user-event`
- Route Handlers (`app/api/appointments`, `app/api/waiting-list`, `app/api/blackout-dates`, `app/api/checkout`, `app/api/shopify`) with MSW intercepting outbound Shopify/Resend calls and test/mocked Prisma boundaries where appropriate
- Async Server Components and form flows

**Query priority:**
1. `getByRole` / `getByLabelText`
2. `getByPlaceholderText`
3. `getByText`
4. `getByTestId` (last resort only)

### 4. E2E Tests (Playwright)

Fewest tests, focused on real end-to-end user paths:

- Booking journey: package selection → date selection → park selection → booking confirmation → Shopify checkout handoff
- Capacity & blackout enforcement + waiting list flow
- Public content pages and protected `/admin` redirects

**Location:** `tests/` (migrate new E2E tests toward `tests/e2e/` when Vitest is introduced).

## Vitest + RTL + MSW bootstrap reference

When bootstrapping Unit and Integration tests in this repo:

```bash
npm install -D vitest @testing-library/react @testing-library/jest-dom \
  @testing-library/user-event msw jsdom @vitejs/plugin-react
```

- Create `vitest.config.ts` with `environment: "jsdom"`, `setupFiles: ["./tests/setup/vitest-setup.ts"]`, and `@` path alias resolving to repo root.
- Create `tests/setup/vitest-setup.ts` importing `"@testing-library/jest-dom/vitest"`.
- Exclude `tests/e2e/**` (or `tests/*.spec.ts`) from Vitest so Playwright specs are only run by Playwright.
- Update `package.json` scripts so `npm test` runs `vitest run`, `npm run test:watch` runs `vitest`, and `npm run test:e2e` runs `playwright test`.

## Anti-patterns (avoid)

- Testing implementation details (internal state, prop plumbing, private methods) — assert observable behavior.
- Mocking child components (`vi.mock("./Child")`) — mock at the network boundary with MSW.
- Shallow rendering — always use `render()`.
- Snapshot tests — write explicit assertions.
- Chasing 100% coverage — optimize for behavioral confidence anchored to `features/<area>/<name>.feature`.

## Naming conventions

- File: `<module-name>.test.ts` or `<module-name>.test.tsx` (Playwright E2E: `<journey>.spec.ts`)
- `describe`: module, function, or component name
- `it`: `"should <expected behavior> when <condition>"`
