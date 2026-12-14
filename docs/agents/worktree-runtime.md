# Parallel Worktree Runtime

Use this procedure before running a local server or browser test. It applies to every non-primary worktree, including one created by an IDE or another agent.

## 1. Identify the worktree role

```bash
git worktree list --porcelain
```

The first `worktree` entry is the primary checkout. A worktree is non-primary when `git rev-parse --show-toplevel` differs from that path.

- The primary checkout may use port 3000.
- A non-primary worktree must use its own port. Never infer that a responsive process on port 3000 serves the current worktree.
- Never stop a process owned by another worktree or the user.

## 2. Hydrate a non-primary worktree

Ignored runtime files are not copied by `git worktree add`. From the non-primary worktree, run this initialization before starting the app:

```bash
primary="$(git worktree list --porcelain | sed -n 's/^worktree //p' | head -n 1)"

test -f .env.local || {
  test -f "$primary/.env.local" || {
    printf 'Missing %s/.env.local; ask the user for runtime credentials.\n' "$primary" >&2
    exit 1
  }
  cp "$primary/.env.local" .env.local
}

test -f .vercel/repo.json || test -f .vercel/project.json || {
  if [ -f "$primary/.vercel/repo.json" ]; then
    mkdir -p .vercel && cp "$primary/.vercel/repo.json" .vercel/repo.json
  elif [ -f "$primary/.vercel/project.json" ]; then
    mkdir -p .vercel && cp "$primary/.vercel/project.json" .vercel/project.json
  else
    printf 'Missing Vercel link in %s/.vercel (neither repo.json nor project.json found); ask the user to link Vercel.\n' "$primary" >&2
    exit 1
  fi
}

test -d node_modules || npm ci
test -d lib/generated/prisma || npx prisma generate
```

Do not overwrite existing `.env.local` or `.vercel/repo.json`/`.vercel/project.json`: a worktree may intentionally use different local credentials or a different Vercel project. If the primary checkout does not contain either source file, stop and ask the user to provide the required environment or Vercel link. Do not invent values, commit those files, or use a production-data fallback.

Completion criterion: `.env.local`, `.vercel/repo.json` (or `.vercel/project.json`), `node_modules`, and `lib/generated/prisma` exist in the current worktree.

## 3. Start an isolated server

Start a server only when the task needs browser interaction or E2E validation. Static checks and Vitest do not need one.

For a non-primary worktree, find a free port in the agent range and start Vercel there:

```bash
port=""
for candidate in $(seq 3100 3199); do
  if ! lsof -ti:"$candidate" >/dev/null 2>&1; then
    port="$candidate"
    break
  fi
done
test -n "$port" || {
  printf 'No isolated development port is available.\n' >&2
  exit 1
}

vercel dev --listen "$port"
```

Use `vercel dev` rather than `npm run dev` or `next dev`. Once it starts, verify the exact worktree server before using it:

```bash
curl -sS -o /dev/null -w "%{http_code}\n" "http://localhost:$port"
```

If no port is available, or the selected server fails to respond, stop and ask the user rather than reusing or terminating another server.

## 4. Browser and E2E validation

Browse the isolated URL explicitly: `http://localhost:$port`. The existing Playwright config (`playwright.config.ts`) defaults to `http://localhost:3000`, so run it against the primary checkout's server unless configured to accept an explicit isolated base URL. Do not point a non-primary worktree's E2E run at an unknown server merely because it answers on port 3000.
