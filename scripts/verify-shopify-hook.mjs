#!/usr/bin/env node
/**
 * verify-shopify-hook.mjs — safe live verification harness for POST /api/checkout/hook.
 *
 * Default mode runs zero-write HTTP probes (safe against any environment):
 *   1. Missing X-Shopify-Hmac-Sha256 header               -> 401
 *   2. Wrong-length X-Shopify-Hmac-Sha256 header          -> 401
 *   3. Valid-length wrong-secret X-Shopify-Hmac-Sha256    -> 401
 *   4. Valid HMAC with missing required Booking Properties -> 400
 *
 * Opt-in --write-test mode runs a full Appointment + Blackout Date round-trip on
 * sentinel date 1970-01-01 and deletes synthetic rows in `finally`. It REFUSES to
 * run unless targeting localhost AND TEST_DATABASE_URL is distinct from every
 * primary database environment variable. Note: start the target local server
 * against the same TEST_DATABASE_URL so HTTP writes land in the isolated test DB.
 *
 * Usage:
 *   SHOPIFY_HOOK_HMAC=... npm run verify:shopify-hook -- --url http://localhost:3000
 *   SHOPIFY_HOOK_HMAC=... TEST_DATABASE_URL=... npm run verify:shopify-hook -- --url http://localhost:3000 --write-test
 */
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";

const PRIMARY_DB_ENV_KEYS = [
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL",
  "POSTGRES_URL_NON_POOLING",
  "POSTGRES_PRISMA_URL",
  "POSTGRES_URL_NO_SSL",
];

const SENTINEL_DATE = "1970-01-01";

/**
 * @param {string} body
 * @param {string} secret
 * @returns {string}
 */
export function signPayload(body, secret) {
  return crypto
    .createHmac("sha256", secret)
    .update(body, "utf8")
    .digest("base64");
}

/**
 * @param {string} urlString
 * @returns {boolean}
 */
export function isLocalhostUrl(urlString) {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1" ||
      parsed.hostname === "[::1]"
    );
  } catch {
    return false;
  }
}

/**
 * @param {{ baseUrl: string; env: Record<string, string | undefined> }} params
 * @returns {{ ok: true; testDatabaseUrl: string } | { ok: false; reason: string }}
 */
export function validateWriteTestGuards({ baseUrl, env }) {
  if (!isLocalhostUrl(baseUrl)) {
    return {
      ok: false,
      reason: `Refusing --write-test against non-localhost URL "${baseUrl}". Write verification is strictly limited to localhost/127.0.0.1.`,
    };
  }

  const testDbUrl = env.TEST_DATABASE_URL?.trim();
  if (!testDbUrl) {
    return {
      ok: false,
      reason:
        "Refusing --write-test because TEST_DATABASE_URL is not set. Provide an isolated test database URL distinct from your primary database.",
    };
  }

  for (const key of PRIMARY_DB_ENV_KEYS) {
    const primaryValue = env[key]?.trim();
    if (primaryValue && primaryValue === testDbUrl) {
      return {
        ok: false,
        reason: `Refusing --write-test because TEST_DATABASE_URL matches ${key}. Use a separate isolated test database.`,
      };
    }
  }

  return { ok: true, testDatabaseUrl: testDbUrl };
}

/**
 * @param {{
 *   baseUrl: string;
 *   secret: string;
 *   fetchImpl?: typeof fetch;
 * }} params
 */
export async function runZeroWriteProbes({
  baseUrl,
  secret,
  fetchImpl = fetch,
}) {
  const endpoint = `${baseUrl.replace(/\/$/, "")}/api/checkout/hook`;
  const incompleteBody = JSON.stringify({
    id: 0,
    line_items: [{ properties: [] }],
  });

  const probes = [
    {
      name: "missing HMAC header -> 401",
      expectedStatus: 401,
      headers: { "content-type": "application/json" },
      body: incompleteBody,
    },
    {
      name: "wrong-length HMAC header -> 401",
      expectedStatus: 401,
      headers: {
        "content-type": "application/json",
        "X-Shopify-Hmac-Sha256": "short-invalid",
      },
      body: incompleteBody,
    },
    {
      name: "wrong-secret HMAC header -> 401",
      expectedStatus: 401,
      headers: {
        "content-type": "application/json",
        "X-Shopify-Hmac-Sha256": signPayload(
          incompleteBody,
          `${secret}-wrong-secret`
        ),
      },
      body: incompleteBody,
    },
    {
      name: "valid HMAC + missing Booking Properties -> 400 (zero DB writes)",
      expectedStatus: 400,
      headers: {
        "content-type": "application/json",
        "X-Shopify-Hmac-Sha256": signPayload(incompleteBody, secret),
      },
      body: incompleteBody,
    },
  ];

  const results = [];
  for (const probe of probes) {
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: probe.headers,
      body: probe.body,
    });
    results.push({
      name: probe.name,
      expectedStatus: probe.expectedStatus,
      actualStatus: response.status,
      passed: response.status === probe.expectedStatus,
    });
  }

  return {
    ok: results.every((r) => r.passed),
    results,
  };
}

/**
 * @typedef {{
 *   connect: () => Promise<void>;
 *   query: (text: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }>;
 *   end: () => Promise<void>;
 * }} DbClientLike
 */

/**
 * @param {{
 *   baseUrl: string;
 *   secret: string;
 *   env: Record<string, string | undefined>;
 *   fetchImpl?: typeof fetch;
 *   createDbClient?: (connectionString: string) => Promise<DbClientLike> | DbClientLike;
 * }} params
 */
export async function runWriteTest({
  baseUrl,
  secret,
  env,
  fetchImpl = fetch,
  createDbClient,
}) {
  const guard = validateWriteTestGuards({ baseUrl, env });
  if (!guard.ok) {
    return { ok: false, error: guard.reason };
  }

  const dbClient = createDbClient
    ? await createDbClient(guard.testDatabaseUrl)
    : await createDefaultPgClient(guard.testDatabaseUrl);

  const endpoint = `${baseUrl.replace(/\/$/, "")}/api/checkout/hook`;
  const syntheticOrderId = Number(
    `9999${crypto.randomInt(100000, 999999)}`
  );
  const syntheticOrderIdStr = String(syntheticOrderId);
  let preExistingBlackout = false;

  await dbClient.connect();
  try {
    const existingBlackout = await dbClient.query(
      'SELECT id FROM "Blackoutdate" WHERE "date" = $1::date LIMIT 1',
      [SENTINEL_DATE]
    );
    preExistingBlackout = existingBlackout.rows.length > 0;

    for (let i = 1; i <= 3; i += 1) {
      const payload = JSON.stringify({
        id: syntheticOrderId,
        line_items: [
          {
            properties: [
              {
                name: "bookingDates",
                value: `${SENTINEL_DATE},magic-kingdom`,
              },
              {
                name: "lineItemID",
                value: `verify-${crypto.randomUUID()}`,
              },
              {
                name: "productType",
                value: "VIP Tour",
              },
            ],
          },
        ],
      });

      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "X-Shopify-Hmac-Sha256": signPayload(payload, secret),
        },
        body: payload,
      });

      if (response.status !== 200) {
        return {
          ok: false,
          error: `Write-test webhook request #${i} expected HTTP 200, received ${response.status}`,
        };
      }
    }

    const appointmentResult = await dbClient.query(
      'SELECT COUNT(*)::int AS count FROM "Appointment" WHERE "shopifyOrderId" = $1',
      [syntheticOrderIdStr]
    );
    const appointmentCount = Number(appointmentResult.rows[0]?.count ?? 0);
    if (appointmentCount !== 3) {
      return {
        ok: false,
        error: `Expected 3 synthetic Appointments for order ${syntheticOrderIdStr}, found ${appointmentCount}`,
      };
    }

    const blackoutResult = await dbClient.query(
      'SELECT COUNT(*)::int AS count FROM "Blackoutdate" WHERE "date" = $1::date',
      [SENTINEL_DATE]
    );
    const blackoutCount = Number(blackoutResult.rows[0]?.count ?? 0);
    if (blackoutCount < 1) {
      return {
        ok: false,
        error: `Expected automatic Blackoutdate for sentinel date ${SENTINEL_DATE}, found ${blackoutCount}`,
      };
    }

    return {
      ok: true,
      orderId: syntheticOrderIdStr,
      appointmentsVerified: appointmentCount,
      blackoutVerified: true,
    };
  } finally {
    try {
      await dbClient.query(
        'DELETE FROM "Appointment" WHERE "shopifyOrderId" = $1',
        [syntheticOrderIdStr]
      );
      if (!preExistingBlackout) {
        await dbClient.query(
          'DELETE FROM "Blackoutdate" WHERE "date" = $1::date',
          [SENTINEL_DATE]
        );
      }
    } finally {
      await dbClient.end();
    }
  }
}

/**
 * @param {string} connectionString
 * @returns {Promise<DbClientLike>}
 */
async function createDefaultPgClient(connectionString) {
  const pgModule = await import("pg");
  const Client = pgModule.Client ?? pgModule.default?.Client;
  return new Client({ connectionString });
}

function parseCliArgs(argv) {
  let baseUrl = process.env.VERIFY_BASE_URL || "http://localhost:3000";
  let writeTest = false;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--write-test") {
      writeTest = true;
    } else if (arg === "--url") {
      const next = argv[i + 1];
      if (!next) {
        throw new Error("--url requires a value");
      }
      baseUrl = next;
      i += 1;
    } else if (arg.startsWith("--url=")) {
      baseUrl = arg.slice("--url=".length);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return { baseUrl, writeTest, help };
}

async function main() {
  const { baseUrl, writeTest, help } = parseCliArgs(process.argv.slice(2));

  if (help) {
    process.stdout.write(
      `Usage: node scripts/verify-shopify-hook.mjs [--url <base-url>] [--write-test]\n\n` +
        `Runs zero-write signed probes against POST /api/checkout/hook by default.\n` +
        `Pass --write-test with a localhost URL (started against the same isolated test DB)\n` +
        `and a distinct TEST_DATABASE_URL for full write+cleanup verification.\n`
    );
    return;
  }

  // Always load .env.local (without overriding explicit shell vars) so primary DB
  // variables from .env.local are visible to validateWriteTestGuards even when
  // SHOPIFY_HOOK_HMAC is supplied directly in the shell environment.
  const dotenv = await import("dotenv");
  dotenv.config({ path: ".env.local", override: false, quiet: true });

  const secret = process.env.SHOPIFY_HOOK_HMAC;
  if (!secret) {
    process.stderr.write(
      "verify-shopify-hook: SHOPIFY_HOOK_HMAC environment variable must be set.\n"
    );
    process.exit(1);
  }

  if (writeTest) {
    const preflightGuard = validateWriteTestGuards({
      baseUrl,
      env: process.env,
    });
    if (!preflightGuard.ok) {
      process.stderr.write(`  [FAIL] ${preflightGuard.reason}\n`);
      process.exit(1);
    }
  }

  process.stdout.write(
    `Running zero-write Checkout Webhook probes against ${baseUrl}...\n`
  );
  const probeOutcome = await runZeroWriteProbes({ baseUrl, secret });
  for (const result of probeOutcome.results) {
    const icon = result.passed ? "PASS" : "FAIL";
    process.stdout.write(
      `  [${icon}] ${result.name} (got HTTP ${result.actualStatus})\n`
    );
  }

  if (!probeOutcome.ok) {
    process.stderr.write("Zero-write probes failed.\n");
    process.exit(1);
  }

  if (writeTest) {
    process.stdout.write(
      `Running isolated --write-test against ${baseUrl} (sentinel date ${SENTINEL_DATE})...\n`
    );
    const writeOutcome = await runWriteTest({
      baseUrl,
      secret,
      env: process.env,
    });
    if (!writeOutcome.ok) {
      process.stderr.write(`  [FAIL] ${writeOutcome.error}\n`);
      process.exit(1);
    }
    process.stdout.write(
      `  [PASS] Verified ${writeOutcome.appointmentsVerified} synthetic Appointments + automatic Blackout Date and cleaned up synthetic rows.\n`
    );
  }

  process.stdout.write("Checkout Webhook verification passed.\n");
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  main().catch((error) => {
    process.stderr.write(
      `verify-shopify-hook: ${error instanceof Error ? error.message : String(error)}\n`
    );
    process.exit(1);
  });
}
