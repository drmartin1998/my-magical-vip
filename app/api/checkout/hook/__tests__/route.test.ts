import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { computeShopifyWebhookHmac } from "@/lib/shopify-webhook";

const {
  appointmentCreateMock,
  appointmentFindManyMock,
  blackoutFindFirstMock,
  blackoutCreateMock,
} = vi.hoisted(() => ({
  appointmentCreateMock: vi.fn(),
  appointmentFindManyMock: vi.fn(),
  blackoutFindFirstMock: vi.fn(),
  blackoutCreateMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    appointment: {
      create: appointmentCreateMock,
      findMany: appointmentFindManyMock,
    },
    blackoutdate: {
      findFirst: blackoutFindFirstMock,
      create: blackoutCreateMock,
    },
  },
}));

import { POST } from "@/app/api/checkout/hook/route";

const TEST_SECRET = "test-checkout-webhook-secret";

function buildSignedRequest(
  rawBody: string,
  options?: { hmacHeader?: string | null; secret?: string }
): NextRequest {
  const headers = new Headers({
    "content-type": "application/json",
  });

  if (options?.hmacHeader !== undefined) {
    if (options.hmacHeader !== null) {
      headers.set("X-Shopify-Hmac-Sha256", options.hmacHeader);
    }
  } else {
    const signature = computeShopifyWebhookHmac(
      rawBody,
      options?.secret ?? TEST_SECRET
    );
    headers.set("X-Shopify-Hmac-Sha256", signature);
  }

  return new NextRequest("http://localhost:3000/api/checkout/hook", {
    method: "POST",
    headers,
    body: rawBody,
  });
}

function makeOrderPayload(overrides?: {
  id?: number;
  bookingDates?: string;
  lineItemId?: string;
  productType?: string;
}): string {
  const properties = [
    {
      name: "bookingDates",
      value: overrides?.bookingDates ?? "2026-09-10,magic-kingdom,epcot",
    },
    {
      name: "lineItemID",
      value: overrides?.lineItemId ?? "line-item-123",
    },
  ];

  if (overrides?.productType !== undefined) {
    properties.push({
      name: "productType",
      value: overrides.productType,
    });
  }

  return JSON.stringify({
    id: overrides?.id ?? 424242,
    line_items: [{ properties }],
  });
}

describe("POST /api/checkout/hook", () => {
  const originalSecret = process.env.SHOPIFY_HOOK_HMAC;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SHOPIFY_HOOK_HMAC = TEST_SECRET;
    appointmentCreateMock.mockResolvedValue({ id: 1 });
    appointmentFindManyMock.mockResolvedValue([{ id: 1 }]);
    blackoutFindFirstMock.mockResolvedValue(null);
    blackoutCreateMock.mockResolvedValue({
      id: 10,
      date: new Date("2026-09-10"),
    });
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.SHOPIFY_HOOK_HMAC;
    } else {
      process.env.SHOPIFY_HOOK_HMAC = originalSecret;
    }
    vi.restoreAllMocks();
  });

  it("should return 401 and write no database records when HMAC header is missing", async () => {
    const req = buildSignedRequest(makeOrderPayload(), { hmacHeader: null });
    const res = await POST(req);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Invalid webhook signature" });
    expect(appointmentCreateMock).not.toHaveBeenCalled();
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should return 401 and write no database records when HMAC signature is invalid", async () => {
    const body = makeOrderPayload();
    const wrongSignature = computeShopifyWebhookHmac(body, "wrong-secret");
    const req = buildSignedRequest(body, { hmacHeader: wrongSignature });

    const res = await POST(req);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Invalid webhook signature" });
    expect(appointmentCreateMock).not.toHaveBeenCalled();
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should return 401 without failing with 500 when HMAC signature has an unexpected length", async () => {
    const req = buildSignedRequest(makeOrderPayload(), {
      hmacHeader: "not-a-valid-length-hmac",
    });

    const res = await POST(req);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Invalid webhook signature" });
    expect(appointmentCreateMock).not.toHaveBeenCalled();
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should return 401 and write no database records when SHOPIFY_HOOK_HMAC is not configured", async () => {
    delete process.env.SHOPIFY_HOOK_HMAC;
    const req = buildSignedRequest(makeOrderPayload());

    const res = await POST(req);

    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Invalid webhook signature" });
    expect(appointmentCreateMock).not.toHaveBeenCalled();
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should return 400 and write no database records when JSON payload is malformed", async () => {
    const req = buildSignedRequest("{bad-json");

    const res = await POST(req);

    expect(res.status).toBe(400);
    expect(appointmentCreateMock).not.toHaveBeenCalled();
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should return 400 and write no database records when line_items is missing or empty", async () => {
    const missingItemsRes = await POST(
      buildSignedRequest(JSON.stringify({ id: 100 }))
    );
    expect(missingItemsRes.status).toBe(400);

    const emptyItemsRes = await POST(
      buildSignedRequest(JSON.stringify({ id: 100, line_items: [] }))
    );
    expect(emptyItemsRes.status).toBe(400);
    expect(appointmentCreateMock).not.toHaveBeenCalled();
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should return 400 and write no database records when line item properties are missing", async () => {
    const res = await POST(
      buildSignedRequest(JSON.stringify({ id: 100, line_items: [{}] }))
    );

    expect(res.status).toBe(400);
    expect(appointmentCreateMock).not.toHaveBeenCalled();
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should return 400 and write no database records when required Booking Properties are missing or malformed", async () => {
    const missingPropsRes = await POST(
      buildSignedRequest(
        JSON.stringify({
          id: 100,
          line_items: [{ properties: [{ name: "productType", value: "VIP" }] }],
        })
      )
    );
    expect(missingPropsRes.status).toBe(400);

    const nullEntryRes = await POST(
      buildSignedRequest(
        JSON.stringify({
          id: 100,
          line_items: [{ properties: [null] }],
        })
      )
    );
    expect(nullEntryRes.status).toBe(400);

    const badDateRes = await POST(
      buildSignedRequest(
        makeOrderPayload({
          bookingDates: "not-a-date,magic-kingdom",
        })
      )
    );
    expect(badDateRes.status).toBe(400);

    expect(appointmentCreateMock).not.toHaveBeenCalled();
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should create one Appointment per booked day without emitting HMAC digests or raw payloads when webhook is valid", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const rawBody = makeOrderPayload({
      id: 777001,
      bookingDates: "2026-09-10,magic-kingdom,epcot|2026-09-11,animal-kingdom",
      lineItemId: "line-abc-1",
      productType: "VIP Tour",
    });
    const signature = computeShopifyWebhookHmac(rawBody, TEST_SECRET);

    const res = await POST(buildSignedRequest(rawBody));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(appointmentCreateMock).toHaveBeenCalledTimes(2);
    expect(appointmentCreateMock).toHaveBeenNthCalledWith(1, {
      data: {
        shopifyOrderId: "777001",
        lineItemId: "line-abc-1",
        date: new Date("2026-09-10"),
        park: "magic-kingdom,epcot",
        type: "VIP Tour",
      },
    });
    expect(appointmentCreateMock).toHaveBeenNthCalledWith(2, {
      data: {
        shopifyOrderId: "777001",
        lineItemId: "line-abc-1",
        date: new Date("2026-09-11"),
        park: "animal-kingdom",
        type: "VIP Tour",
      },
    });

    const loggedOutput = logSpy.mock.calls.flat().join(" ");
    expect(loggedOutput).not.toContain(signature);
    expect(loggedOutput).not.toContain("Computed hash");
    expect(loggedOutput).not.toContain("Received HMAC header");
    expect(loggedOutput).not.toContain("Received Shopify webhook");
  });

  it("should create a Blackout Date when a standard booking reaches three or more Appointments and leave dates under three open", async () => {
    appointmentFindManyMock
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }])
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }, { id: 3 }]);

    const rawBody = makeOrderPayload({
      id: 888001,
      bookingDates: "2026-10-01,epcot|2026-10-02,magic-kingdom",
      lineItemId: "line-cap-1",
      productType: "VIP Tour",
    });

    const res = await POST(buildSignedRequest(rawBody));

    expect(res.status).toBe(200);
    expect(blackoutFindFirstMock).toHaveBeenCalledTimes(1);
    expect(blackoutFindFirstMock).toHaveBeenCalledWith({
      where: { date: new Date("2026-10-02") },
    });
    expect(blackoutCreateMock).toHaveBeenCalledTimes(1);
    expect(blackoutCreateMock).toHaveBeenCalledWith({
      data: { date: new Date("2026-10-02") },
    });
  });

  it("should not create a duplicate Blackout Date when one already exists for a full date", async () => {
    appointmentFindManyMock.mockResolvedValue([{ id: 1 }, { id: 2 }, { id: 3 }]);
    blackoutFindFirstMock.mockResolvedValue({
      id: 55,
      date: new Date("2026-10-05"),
    });

    const rawBody = makeOrderPayload({
      bookingDates: "2026-10-05,magic-kingdom",
      productType: "VIP Tour",
    });

    const res = await POST(buildSignedRequest(rawBody));

    expect(res.status).toBe(200);
    expect(blackoutFindFirstMock).toHaveBeenCalledTimes(1);
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should create Appointments without creating Blackout Dates when product type is Multi-Pass", async () => {
    appointmentFindManyMock.mockResolvedValue([
      { id: 1 },
      { id: 2 },
      { id: 3 },
      { id: 4 },
    ]);

    const rawBody = makeOrderPayload({
      id: 999001,
      bookingDates: "2026-11-12,hollywood-studios",
      lineItemId: "line-mp-1",
      productType: "Multi-Pass",
    });

    const res = await POST(buildSignedRequest(rawBody));

    expect(res.status).toBe(200);
    expect(appointmentCreateMock).toHaveBeenCalledTimes(1);
    expect(appointmentCreateMock).toHaveBeenCalledWith({
      data: {
        shopifyOrderId: "999001",
        lineItemId: "line-mp-1",
        date: new Date("2026-11-12"),
        park: "hollywood-studios",
        type: "Multi-Pass",
      },
    });
    expect(appointmentFindManyMock).not.toHaveBeenCalled();
    expect(blackoutFindFirstMock).not.toHaveBeenCalled();
    expect(blackoutCreateMock).not.toHaveBeenCalled();
  });

  it("should log an error, continue processing remaining dates, and return 200 when one booking fails in a multi-day order", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    appointmentCreateMock
      .mockRejectedValueOnce(new Error("DB timeout on first date"))
      .mockResolvedValueOnce({ id: 2 });

    const rawBody = makeOrderPayload({
      id: 555001,
      bookingDates: "2026-12-01,epcot|2026-12-02,magic-kingdom",
      lineItemId: "line-partial-1",
      productType: "VIP Tour",
    });

    const res = await POST(buildSignedRequest(rawBody));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(appointmentCreateMock).toHaveBeenCalledTimes(2);
    expect(appointmentCreateMock).toHaveBeenNthCalledWith(2, {
      data: {
        shopifyOrderId: "555001",
        lineItemId: "line-partial-1",
        date: new Date("2026-12-02"),
        park: "magic-kingdom",
        type: "VIP Tour",
      },
    });
    expect(errorSpy).toHaveBeenCalled();
  });
});
