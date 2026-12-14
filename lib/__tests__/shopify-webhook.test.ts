import { describe, expect, it } from "vitest";
import {
  computeShopifyWebhookHmac,
  parseCheckoutWebhookPayload,
  verifyShopifyWebhookSignature,
} from "@/lib/shopify-webhook";

describe("verifyShopifyWebhookSignature", () => {
  const secret = "test-shopify-webhook-secret";
  const body = JSON.stringify({ id: 1001, line_items: [] });

  it("should return true when HMAC header matches computed SHA-256 base64 digest", () => {
    const signature = computeShopifyWebhookHmac(body, secret);
    expect(verifyShopifyWebhookSignature(body, signature, secret)).toBe(true);
  });

  it("should return false when webhook secret is missing or empty", () => {
    const signature = computeShopifyWebhookHmac(body, secret);
    expect(verifyShopifyWebhookSignature(body, signature, undefined)).toBe(
      false
    );
    expect(verifyShopifyWebhookSignature(body, signature, "")).toBe(false);
  });

  it("should return false when HMAC header is missing or empty", () => {
    expect(verifyShopifyWebhookSignature(body, null, secret)).toBe(false);
    expect(verifyShopifyWebhookSignature(body, "", secret)).toBe(false);
  });

  it("should return false without throwing when HMAC header has an unexpected length", () => {
    expect(() =>
      verifyShopifyWebhookSignature(body, "short-invalid", secret)
    ).not.toThrow();
    expect(
      verifyShopifyWebhookSignature(body, "short-invalid", secret)
    ).toBe(false);
  });

  it("should return false when signature was computed with a different secret or tampered body", () => {
    const wrongSecretSignature = computeShopifyWebhookHmac(
      body,
      "different-secret"
    );
    expect(
      verifyShopifyWebhookSignature(body, wrongSecretSignature, secret)
    ).toBe(false);

    const originalSignature = computeShopifyWebhookHmac(body, secret);
    const tamperedBody = JSON.stringify({ id: 9999, line_items: [] });
    expect(
      verifyShopifyWebhookSignature(tamperedBody, originalSignature, secret)
    ).toBe(false);
  });
});

describe("parseCheckoutWebhookPayload", () => {
  it("should return parsed order and bookings when payload is valid", () => {
    const rawBody = JSON.stringify({
      id: 987654321,
      line_items: [
        {
          properties: [
            {
              name: "bookingDates",
              value: "2026-08-15,magic-kingdom,epcot|2026-08-16,animal-kingdom",
            },
            { name: "lineItemID", value: "uuid-999" },
            { name: "productType", value: "Multi-Pass" },
          ],
        },
      ],
    });

    expect(parseCheckoutWebhookPayload(rawBody)).toEqual({
      ok: true,
      data: {
        shopifyOrderId: "987654321",
        lineItemId: "uuid-999",
        productType: "Multi-Pass",
        bookings: [
          {
            date: "2026-08-15",
            parks: ["magic-kingdom", "epcot"],
            parkNames: "magic-kingdom,epcot",
          },
          {
            date: "2026-08-16",
            parks: ["animal-kingdom"],
            parkNames: "animal-kingdom",
          },
        ],
      },
    });
  });

  it("should fail when JSON is malformed", () => {
    const result = parseCheckoutWebhookPayload("{not-valid-json");
    expect(result.ok).toBe(false);
  });

  it("should fail when line_items are missing or empty", () => {
    expect(parseCheckoutWebhookPayload(JSON.stringify({ id: 1 })).ok).toBe(
      false
    );
    expect(
      parseCheckoutWebhookPayload(JSON.stringify({ id: 1, line_items: [] })).ok
    ).toBe(false);
  });

  it("should fail when line item properties are missing", () => {
    expect(
      parseCheckoutWebhookPayload(
        JSON.stringify({ id: 1, line_items: [{}] })
      ).ok
    ).toBe(false);
  });

  it("should fail when required Booking Properties are missing", () => {
    expect(
      parseCheckoutWebhookPayload(
        JSON.stringify({
          id: 1,
          line_items: [{ properties: [{ name: "productType", value: "VIP" }] }],
        })
      ).ok
    ).toBe(false);
  });

  it("should fail when order id is missing", () => {
    expect(
      parseCheckoutWebhookPayload(
        JSON.stringify({
          line_items: [
            {
              properties: [
                { name: "bookingDates", value: "2026-08-15,epcot" },
                { name: "lineItemID", value: "uuid-1" },
              ],
            },
          ],
        })
      ).ok
    ).toBe(false);
  });
});
