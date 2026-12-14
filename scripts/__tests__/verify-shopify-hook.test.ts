import { describe, expect, it, vi } from "vitest";
import {
  isLocalhostUrl,
  runWriteTest,
  runZeroWriteProbes,
  signPayload,
  validateWriteTestGuards,
} from "@/scripts/verify-shopify-hook.mjs";
import { verifyShopifyWebhookSignature } from "@/lib/shopify-webhook";

describe("verify-shopify-hook safety guards", () => {
  it("should accept only localhost and loopback origins when checking target URLs", () => {
    expect(isLocalhostUrl("http://localhost:3000")).toBe(true);
    expect(isLocalhostUrl("http://127.0.0.1:3100")).toBe(true);
    expect(isLocalhostUrl("http://[::1]:3000")).toBe(true);
    expect(isLocalhostUrl("https://mymagicalvip.com")).toBe(false);
    expect(isLocalhostUrl("https://preview.vercel.app")).toBe(false);
    expect(isLocalhostUrl("http://localhost.evil.com")).toBe(false);
    expect(isLocalhostUrl("not-a-url")).toBe(false);
  });

  it("should refuse --write-test when target URL is not localhost", () => {
    const result = validateWriteTestGuards({
      baseUrl: "https://mymagicalvip.com",
      env: {
        DATABASE_URL: "postgres://prod-host/db",
        TEST_DATABASE_URL: "postgres://test-host/test_db",
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/localhost/i);
    }
  });

  it("should refuse --write-test when TEST_DATABASE_URL is missing or blank", () => {
    const result = validateWriteTestGuards({
      baseUrl: "http://localhost:3000",
      env: {
        DATABASE_URL: "postgres://prod-host/db",
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/TEST_DATABASE_URL/);
    }
  });

  it("should refuse --write-test when TEST_DATABASE_URL matches any primary database URL", () => {
    const sharedUrl = "postgres://neon-prod/main";

    for (const key of [
      "DATABASE_URL",
      "DATABASE_URL_UNPOOLED",
      "POSTGRES_URL",
      "POSTGRES_URL_NON_POOLING",
      "POSTGRES_PRISMA_URL",
      "POSTGRES_URL_NO_SSL",
    ]) {
      const result = validateWriteTestGuards({
        baseUrl: "http://localhost:3000",
        env: {
          [key]: sharedUrl,
          TEST_DATABASE_URL: `  ${sharedUrl}  `,
        },
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reason).toContain(key);
      }
    }
  });

  it("should allow --write-test when targeting localhost with a distinct TEST_DATABASE_URL", () => {
    const result = validateWriteTestGuards({
      baseUrl: "http://localhost:3100",
      env: {
        DATABASE_URL: "postgres://neon-prod/main",
        TEST_DATABASE_URL: "postgres://localhost:5432/test_db",
      },
    });

    expect(result).toEqual({
      ok: true,
      testDatabaseUrl: "postgres://localhost:5432/test_db",
    });
  });
});

describe("runZeroWriteProbes", () => {
  it("should pass when missing, wrong-length, and invalid HMAC return 401 and signed incomplete payload returns 400", async () => {
    const secret = "probe-secret";
    const fetchMock = vi.fn(
      async (url: string | URL | Request, init?: RequestInit) => {
        expect(String(url)).toBe("http://localhost:3000/api/checkout/hook");
        const headers = new Headers(init?.headers);
        const hmac = headers.get("X-Shopify-Hmac-Sha256");
        const body = String(init?.body ?? "");

        if (!verifyShopifyWebhookSignature(body, hmac, secret)) {
          return new Response(JSON.stringify({ error: "Invalid" }), {
            status: 401,
          });
        }

        return new Response(JSON.stringify({ error: "Missing properties" }), {
          status: 400,
        });
      }
    );

    const outcome = await runZeroWriteProbes({
      baseUrl: "http://localhost:3000",
      secret,
      fetchImpl: fetchMock,
    });

    expect(outcome.ok).toBe(true);
    expect(outcome.results).toHaveLength(4);
    expect(outcome.results.every((r: { passed: boolean }) => r.passed)).toBe(
      true
    );
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("should fail when any probe returns an unexpected HTTP status", async () => {
    const fetchMock = vi.fn(async () => new Response("error", { status: 500 }));

    const outcome = await runZeroWriteProbes({
      baseUrl: "http://localhost:3000",
      secret: "probe-secret",
      fetchImpl: fetchMock,
    });

    expect(outcome.ok).toBe(false);
    expect(outcome.results.some((r: { passed: boolean }) => !r.passed)).toBe(
      true
    );
  });
});

describe("signPayload", () => {
  it("should produce a valid HMAC signature when verified with the same secret", () => {
    const body = JSON.stringify({ id: 123 });
    const sig = signPayload(body, "my-secret");
    expect(verifyShopifyWebhookSignature(body, sig, "my-secret")).toBe(true);
  });
});

describe("runWriteTest", () => {
  it("should refuse before sending any HTTP request or opening a database connection when guards fail", async () => {
    const fetchMock = vi.fn();
    const createDbClient = vi.fn();

    const outcome = await runWriteTest({
      baseUrl: "https://mymagicalvip.com",
      secret: "test-secret",
      env: {
        DATABASE_URL: "postgres://prod/db",
        TEST_DATABASE_URL: "postgres://test/db",
      },
      fetchImpl: fetchMock,
      createDbClient,
    });

    expect(outcome.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(createDbClient).not.toHaveBeenCalled();
  });

  it("should send signed synthetic requests, verify rows, and clean up synthetic rows in finally when guards pass", async () => {
    const queries: Array<{ text: string; values?: unknown[] }> = [];
    const endMock = vi.fn().mockResolvedValue(undefined);
    const connectMock = vi.fn().mockResolvedValue(undefined);

    const queryMock = vi.fn(async (text: string, values?: unknown[]) => {
      queries.push({ text, values });

      if (text.includes('FROM "Blackoutdate"') && queries.length === 1) {
        return { rows: [] };
      }
      if (text.includes('COUNT(*)::int AS count FROM "Appointment"')) {
        return { rows: [{ count: 3 }] };
      }
      if (text.includes('COUNT(*)::int AS count FROM "Blackoutdate"')) {
        return { rows: [{ count: 1 }] };
      }
      return { rows: [] };
    });

    const createDbClient = vi.fn(() => ({
      connect: connectMock,
      query: queryMock,
      end: endMock,
    }));

    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    });

    const outcome = await runWriteTest({
      baseUrl: "http://localhost:3000",
      secret: "test-secret",
      env: {
        DATABASE_URL: "postgres://prod/db",
        TEST_DATABASE_URL: "postgres://localhost/test_db",
      },
      fetchImpl: fetchMock,
      createDbClient,
    });

    expect(outcome.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(connectMock).toHaveBeenCalledTimes(1);
    expect(
      queries.some((q) => q.text.includes('DELETE FROM "Appointment"'))
    ).toBe(true);
    expect(
      queries.some((q) => q.text.includes('DELETE FROM "Blackoutdate"'))
    ).toBe(true);
    expect(endMock).toHaveBeenCalledTimes(1);
  });

  it("should still delete synthetic rows and close DB connection in finally when verification fails mid-run", async () => {
    const queries: Array<{ text: string; values?: unknown[] }> = [];
    const endMock = vi.fn().mockResolvedValue(undefined);
    const connectMock = vi.fn().mockResolvedValue(undefined);

    const queryMock = vi.fn(async (text: string, values?: unknown[]) => {
      queries.push({ text, values });
      if (text.includes('FROM "Blackoutdate"') && queries.length === 1) {
        return { rows: [] };
      }
      if (text.includes('COUNT(*)::int AS count FROM "Appointment"')) {
        return { rows: [{ count: 1 }] };
      }
      return { rows: [] };
    });

    const outcome = await runWriteTest({
      baseUrl: "http://localhost:3000",
      secret: "test-secret",
      env: {
        DATABASE_URL: "postgres://prod/db",
        TEST_DATABASE_URL: "postgres://localhost/test_db",
      },
      fetchImpl: vi.fn(
        async () =>
          new Response(JSON.stringify({ success: true }), { status: 200 })
      ),
      createDbClient: () => ({
        connect: connectMock,
        query: queryMock,
        end: endMock,
      }),
    });

    expect(outcome.ok).toBe(false);
    expect(
      queries.some((q) => q.text.includes('DELETE FROM "Appointment"'))
    ).toBe(true);
    expect(
      queries.some((q) => q.text.includes('DELETE FROM "Blackoutdate"'))
    ).toBe(true);
    expect(endMock).toHaveBeenCalledTimes(1);
  });
});
