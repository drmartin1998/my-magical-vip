import { describe, expect, it } from "vitest";
import {
  buildBookingCartAttributes,
  extractBookingProperties,
  formatBookingDates,
  parseBookingDates,
} from "@/lib/booking-properties";

describe("booking-properties", () => {
  it("should round-trip single-day and multi-day Booking Properties when converting checkout attributes to webhook properties", () => {
    const attributes = buildBookingCartAttributes({
      bookings: [
        { date: "2026-05-10", parks: ["magic-kingdom", "epcot"] },
        { date: "2026-05-11", parks: ["hollywood-studios"] },
      ],
      lineItemId: "line-item-uuid-123",
      productType: "VIP Tour",
    });

    expect(attributes).toEqual([
      {
        key: "bookingDates",
        value: "2026-05-10,magic-kingdom,epcot|2026-05-11,hollywood-studios",
      },
      { key: "lineItemID", value: "line-item-uuid-123" },
      { key: "productType", value: "VIP Tour" },
    ]);

    const webhookProperties = attributes.map(({ key, value }) => ({
      name: key,
      value,
    }));

    expect(extractBookingProperties(webhookProperties)).toEqual({
      lineItemId: "line-item-uuid-123",
      productType: "VIP Tour",
      bookings: [
        {
          date: "2026-05-10",
          parks: ["magic-kingdom", "epcot"],
          parkNames: "magic-kingdom,epcot",
        },
        {
          date: "2026-05-11",
          parks: ["hollywood-studios"],
          parkNames: "hollywood-studios",
        },
      ],
    });
  });

  it("should default productType to empty string when productType property is omitted", () => {
    const result = extractBookingProperties([
      { name: "bookingDates", value: "2026-06-01,animal-kingdom" },
      { name: "lineItemID", value: "line-item-456" },
    ]);

    expect(result).toEqual({
      lineItemId: "line-item-456",
      productType: "",
      bookings: [
        {
          date: "2026-06-01",
          parks: ["animal-kingdom"],
          parkNames: "animal-kingdom",
        },
      ],
    });
  });

  it("should return null when required Booking Properties are missing or empty", () => {
    expect(extractBookingProperties(undefined)).toBeNull();
    expect(extractBookingProperties([])).toBeNull();
    expect(
      extractBookingProperties([{ name: "lineItemID", value: "abc" }])
    ).toBeNull();
    expect(
      extractBookingProperties([
        { name: "bookingDates", value: "2026-06-01,epcot" },
      ])
    ).toBeNull();
    expect(
      extractBookingProperties([
        { name: "bookingDates", value: "   " },
        { name: "lineItemID", value: "abc" },
      ])
    ).toBeNull();
    expect(
      extractBookingProperties([
        { name: "bookingDates", value: "2026-06-01,epcot" },
        { name: "lineItemID", value: "   " },
      ])
    ).toBeNull();
  });

  it("should format and parse entries cleanly when a booked day has no parks", () => {
    const formatted = formatBookingDates([{ date: "2026-07-04", parks: [] }]);
    expect(formatted).toBe("2026-07-04,");
    expect(parseBookingDates(formatted)).toEqual([
      { date: "2026-07-04", parks: [], parkNames: "" },
    ]);
  });

  it("should return an empty list when raw bookingDates contains an empty or invalid date", () => {
    expect(parseBookingDates("")).toEqual([]);
    expect(parseBookingDates(",magic-kingdom")).toEqual([]);
    expect(parseBookingDates("2026-07-04,epcot|,magic-kingdom")).toEqual([]);
    expect(parseBookingDates("not-a-date,epcot")).toEqual([]);
    expect(parseBookingDates("2026-02-30,epcot")).toEqual([]);
  });

  it("should return null without throwing when properties array contains null or non-object entries", () => {
    const malformed = [null, "bad"] as unknown as Parameters<
      typeof extractBookingProperties
    >[0];
    expect(() => extractBookingProperties(malformed)).not.toThrow();
    expect(extractBookingProperties(malformed)).toBeNull();
  });
});
