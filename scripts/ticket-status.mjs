#!/usr/bin/env node
/**
 * ticket-status.mjs — the single owner of ticket lifecycle transitions.
 *
 * Contract:   .agents/skills/ticket-status/SKILL.md
 * Vocabulary: docs/agents/triage-labels.md
 *
 * Usage: node scripts/ticket-status.mjs <command> <issue> [options]
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MARKER = "<!-- ticket-status -->";
const TRAIL_OPEN = "<!-- trail -->";
const TRAIL_CLOSE = "<!-- /trail -->";
const STATUS_LABELS = [
  "status:in-progress",
  "status:in-review",
  "status:merged",
  "status:shipped",
  "status:blocked",
];

// Under WSL the Windows gh install is reachable as gh.exe and is often not on
// PATH as plain `gh`.
function resolveGh() {
  for (const candidate of ["gh", "gh.exe"]) {
    try {
      execFileSync(candidate, ["--version"], { stdio: "ignore" });
      return candidate;
    } catch {
      /* try the next candidate */
    }
  }
  die("gh CLI not found on PATH (tried 'gh' and 'gh.exe')");
}

function die(message) {
  process.stderr.write(`ticket-status: ${message}\n`);
  process.exit(1);
}

const USAGE = `Usage: node scripts/ticket-status.mjs <command> <issue> [options]

Commands:
  claim     <issue>                  ready-for-agent -> status:in-progress, assign @me
  review    <issue> --pr <n>         -> status:in-review
  merged    <issue> --pr <n>         -> status:merged
  shipped   <issue> --url <url>      -> status:shipped
  blocked   <issue> --reason <text>  -> status:blocked
  unblock   <issue>                  -> status:in-progress
  criterion <issue> --index <n>      tick the nth UNCHECKED acceptance criterion
  show      <issue>                  print labels + the status block

Options:
  --branch <name>   record the working branch in the status block
  --note <text>     append a line to the trail
`;

const argv = process.argv.slice(2);
if (argv.length < 2 || argv.includes("-h") || argv.includes("--help")) {
  process.stdout.write(USAGE);
  process.exit(argv.includes("-h") || argv.includes("--help") ? 0 : 2);
}

const GH = resolveGh();

/** Run gh and return trimmed stdout. */
function gh(args, { allowFailure = false } = {}) {
  try {
    return execFileSync(GH, args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }).trim();
  } catch (error) {
    if (allowFailure) return "";
    const detail = (error.stderr || error.message || "").toString().trim();
    die(`gh ${args.join(" ")} failed: ${detail}`);
  }
}

function ghJson(args) {
  const out = gh(args);
  return out ? JSON.parse(out) : null;
}

const now = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

const REPO = gh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]);

// --- status comment --------------------------------------------------------

function statusCommentId(issue) {
  const comments = ghJson([
    "api",
    `repos/${REPO}/issues/${issue}/comments`,
    "--paginate",
    "--jq",
    `[.[] | select(.body | startswith(${JSON.stringify(MARKER)}))] | last | .id // empty`,
  ]);
  return comments ?? null;
}

function currentTrail(commentId) {
  if (!commentId) return "";
  const body = gh(["api", `repos/${REPO}/issues/comments/${commentId}`, "--jq", ".body"]);
  const start = body.indexOf(TRAIL_OPEN);
  const end = body.indexOf(TRAIL_CLOSE);
  if (start === -1 || end === -1) return "";
  return body.slice(start + TRAIL_OPEN.length, end).trim();
}

/** Read a `| Label | value |` row out of an existing status block. */
function currentField(commentId, label) {
  if (!commentId) return "";
  const body = gh(["api", `repos/${REPO}/issues/comments/${commentId}`, "--jq", ".body"]);
  const match = body.match(new RegExp(`^\\| ${label} \\| (.+) \\|$`, "m"));
  const value = match?.[1]?.trim() ?? "";
  return value === "—" ? "" : value;
}

function setStatusLabel(issue, want) {
  const present = ghJson([
    "issue",
    "view",
    String(issue),
    "--json",
    "labels",
    "--jq",
    "[.labels[].name]",
  ]);
  const args = ["issue", "edit", String(issue), "--add-label", want];
  for (const label of STATUS_LABELS) {
    if (label !== want && present.includes(label)) args.push("--remove-label", label);
  }
  // Any status implies the ticket is no longer unclaimed, so the triage label
  // must go even if the transition skipped `claim`.
  if (present.includes("ready-for-agent")) args.push("--remove-label", "ready-for-agent");
  gh(args);
}

function writeStatus({ issue, state, stage, branch, pr, deploy, note }) {
  const ts = now();
  const commentId = statusCommentId(issue);
  let trail = currentTrail(commentId);
  if (note) {
    const line = `- \`${ts}\` — ${note}`;
    trail = trail ? `${trail}\n${line}` : line;
  }

  // Carry forward anything the caller did not restate, so a transition never
  // erases a previously recorded branch, PR, or deploy URL.
  const resolvedBranch = branch || currentField(commentId, "Branch");
  const resolvedPr = pr || currentField(commentId, "PR");
  const resolvedDeploy = deploy || currentField(commentId, "Deploy");

  const body = `${MARKER}
**Status:** \`${state}\` · **Stage:** ${stage} · **Updated:** \`${ts}\`

| Link | Value |
|------|-------|
| Branch | ${resolvedBranch || "—"} |
| PR | ${resolvedPr || "—"} |
| Deploy | ${resolvedDeploy || "—"} |

${TRAIL_OPEN}
${trail}
${TRAIL_CLOSE}`;

  if (commentId) {
    gh(["api", "--method", "PATCH", `repos/${REPO}/issues/comments/${commentId}`, "-f", `body=${body}`]);
  } else {
    gh(["api", "--method", "POST", `repos/${REPO}/issues/${issue}/comments`, "-f", `body=${body}`]);
  }
}

// --- acceptance criteria ---------------------------------------------------

function tickCriterion(issue, index) {
  const body = gh(["issue", "view", String(issue), "--json", "body", "--jq", ".body"]);
  const lines = body.split("\n");
  const unchecked = lines.filter((line) => /^- \[ \]/.test(line)).length;
  if (index < 1 || index > unchecked) {
    die(`issue #${issue} has ${unchecked} unchecked criteria; cannot tick #${index}`);
  }

  let seen = 0;
  return lines
    .map((line) => {
      if (!/^- \[ \]/.test(line)) return line;
      seen += 1;
      return seen === index ? line.replace(/^- \[ \]/, "- [x]") : line;
    })
    .join("\n");
}

// --- argument parsing ------------------------------------------------------

const [command, issueArg, ...rest] = argv;
if (!/^\d+$/.test(issueArg)) die(`issue must be a number, got '${issueArg}'`);
const issue = Number(issueArg);

const opts = { branch: "", pr: "", deploy: "", note: "", reason: "", index: 0 };
for (let i = 0; i < rest.length; i += 2) {
  const flag = rest[i];
  const value = rest[i + 1];
  if (value === undefined) die(`missing value for ${flag}`);
  switch (flag) {
    case "--branch": opts.branch = value; break;
    case "--pr": opts.pr = `#${value}`; break;
    case "--url": opts.deploy = value; break;
    case "--note": opts.note = value; break;
    case "--reason": opts.reason = value; break;
    case "--index": opts.index = Number(value); break;
    default: die(`unknown option: ${flag}`);
  }
}

// --- commands --------------------------------------------------------------

switch (command) {
  case "claim": {
    gh(["issue", "edit", String(issue), "--add-assignee", "@me"]);
    setStatusLabel(issue, "status:in-progress");
    const login = gh(["api", "user", "--jq", ".login"]);
    writeStatus({
      issue,
      state: "status:in-progress",
      stage: "5 — implement",
      branch: opts.branch,
      note: `claimed by @${login}${opts.note ? ` — ${opts.note}` : ""}`,
    });
    break;
  }

  case "review": {
    if (!opts.pr) die("review requires --pr <n>");
    setStatusLabel(issue, "status:in-review");
    writeStatus({
      issue,
      state: "status:in-review",
      stage: "6 — code-review",
      branch: opts.branch,
      pr: opts.pr,
      note: `PR ${opts.pr} opened${opts.note ? ` — ${opts.note}` : ""}`,
    });
    break;
  }

  case "merged": {
    if (!opts.pr) die("merged requires --pr <n>");
    setStatusLabel(issue, "status:merged");
    writeStatus({
      issue,
      state: "status:merged",
      stage: "7 — ship",
      branch: opts.branch,
      pr: opts.pr,
      note: `PR ${opts.pr} merged to main; awaiting production deployment${opts.note ? ` — ${opts.note}` : ""}`,
    });
    break;
  }

  case "shipped": {
    if (!opts.deploy) die("shipped requires --url <production-url>");
    setStatusLabel(issue, "status:shipped");
    writeStatus({
      issue,
      state: "status:shipped",
      stage: "7 — ship",
      branch: opts.branch,
      pr: opts.pr,
      deploy: opts.deploy,
      note: `production deployment succeeded${opts.note ? ` — ${opts.note}` : ""}`,
    });
    break;
  }

  case "blocked": {
    if (!opts.reason) die("blocked requires --reason <text>");
    setStatusLabel(issue, "status:blocked");
    writeStatus({
      issue,
      state: "status:blocked",
      stage: "blocked",
      branch: opts.branch,
      pr: opts.pr,
      deploy: opts.deploy,
      note: `blocked — ${opts.reason}`,
    });
    break;
  }

  case "unblock": {
    setStatusLabel(issue, "status:in-progress");
    writeStatus({
      issue,
      state: "status:in-progress",
      stage: "5 — implement",
      branch: opts.branch,
      pr: opts.pr,
      deploy: opts.deploy,
      note: `unblocked${opts.note ? ` — ${opts.note}` : ""}`,
    });
    break;
  }

  case "criterion": {
    if (!opts.index) die("criterion requires --index <n>");
    const updated = tickCriterion(issue, opts.index);
    const dir = mkdtempSync(join(tmpdir(), "ticket-status-"));
    const file = join(dir, "body.md");
    try {
      writeFileSync(file, updated);
      gh(["issue", "edit", String(issue), "--body-file", file]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    const labels = ghJson([
      "issue",
      "view",
      String(issue),
      "--json",
      "labels",
      "--jq",
      "[.labels[].name]",
    ]);
    const current = labels.find((label) => label.startsWith("status:")) || "status:in-progress";
    writeStatus({
      issue,
      state: current,
      stage: "5 — implement",
      branch: opts.branch,
      pr: opts.pr,
      deploy: opts.deploy,
      note: `acceptance criterion ${opts.index} ticked${opts.note ? ` — ${opts.note}` : ""}`,
    });
    break;
  }

  case "show": {
    const summary = gh([
      "issue",
      "view",
      String(issue),
      "--json",
      "number,title,labels,assignees",
      "--jq",
      '"#\\(.number) \\(.title)\\nlabels: \\([.labels[].name] | join(", "))\\nassignees: \\([.assignees[].login] | join(", "))"',
    ]);
    process.stdout.write(`${summary}\n`);
    const commentId = statusCommentId(issue);
    if (commentId) {
      process.stdout.write(`\n${gh(["api", `repos/${REPO}/issues/comments/${commentId}`, "--jq", ".body"])}\n`);
    } else {
      process.stdout.write("\n(no status block yet)\n");
    }
    break;
  }

  default:
    process.stdout.write(USAGE);
    die(`unknown command: ${command}`);
}
