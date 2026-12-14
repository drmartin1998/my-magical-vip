import crypto from "node:crypto";
import {
  extractBookingProperties,
  type ParsedBookingDayEntry,
  type ShopifyLineItemProperty,
} from "@/lib/booking-properties";

export interface ShopifyWebhookLineItem {
  properties?: ShopifyLineItemProperty[];
}

export interface ShopifyWebhookPayload {
  id?: number | string;
  line_items?: ShopifyWebhookLineItem[];
}

export interface ParsedCheckoutWebhook {
  shopifyOrderId: string;
  lineItemId: string;
  productType: string;
  bookings: ParsedBookingDayEntry[];
}

export type WebhookParseResult =
  | { ok: true; data: ParsedCheckoutWebhook }
  | { ok: false; error: string };

export function computeShopifyWebhookHmac(
  body: string,
  secret: string
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(body, "utf8")
    .digest("base64");
}

export function verifyShopifyWebhookSignature(
  body: string,
  hmacHeader: string | null,
  secret: string | undefined
): boolean {
  if (!secret || !hmacHeader) {
    return false;
  }

  const expectedHash = computeShopifyWebhookHmac(body, secret);
  const expectedBuffer = Buffer.from(expectedHash, "utf8");
  const receivedBuffer = Buffer.from(hmacHeader, "utf8");

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export function parseCheckoutWebhookPayload(
  rawBody: string
): WebhookParseResult {
  let payload: unknown;

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { ok: false, error: "Invalid JSON payload" };
  }

  if (!payload || typeof payload !== "object") {
    return { ok: false, error: "Invalid webhook payload" };
  }

  const typedPayload = payload as ShopifyWebhookPayload;
  const rawId = typedPayload.id;
  if (
    rawId === undefined ||
    rawId === null ||
    (typeof rawId !== "number" && typeof rawId !== "string") ||
    String(rawId).trim() === ""
  ) {
    return { ok: false, error: "Missing order ID" };
  }

  if (
    !Array.isArray(typedPayload.line_items) ||
    typedPayload.line_items.length === 0
  ) {
    return { ok: false, error: "No line items found" };
  }

  const properties = typedPayload.line_items[0]?.properties;
  if (!Array.isArray(properties)) {
    return { ok: false, error: "No properties found" };
  }

  const extracted = extractBookingProperties(properties);
  if (!extracted) {
    return { ok: false, error: "Missing required booking properties" };
  }

  return {
    ok: true,
    data: {
      shopifyOrderId: String(rawId),
      lineItemId: extracted.lineItemId,
      productType: extracted.productType,
      bookings: extracted.bookings,
    },
  };
}
