export const BOOKING_PROPERTY_NAMES = {
  BOOKING_DATES: "bookingDates",
  LINE_ITEM_ID: "lineItemID",
  PRODUCT_TYPE: "productType",
} as const;

export const MULTI_PASS_PRODUCT_TYPE = "Multi-Pass";

export interface BookingDayEntry {
  date: string;
  parks: string[];
}

export interface ParsedBookingDayEntry extends BookingDayEntry {
  parkNames: string;
}

export interface ShopifyCartAttribute {
  key: string;
  value: string;
}

export interface ShopifyLineItemProperty {
  name: string;
  value: string;
}

export interface ParsedBookingProperties {
  bookings: ParsedBookingDayEntry[];
  lineItemId: string;
  productType: string;
}

/**
 * Formats booked dates and park selections into the Shopify line-item
 * `bookingDates` wire format: `YYYY-MM-DD,park1,park2|YYYY-MM-DD,park1`.
 */
export function formatBookingDates(entries: BookingDayEntry[]): string {
  return entries
    .map(({ date, parks }) => `${date},${parks.join(",")}`)
    .join("|");
}

/**
 * Builds the Shopify cart line-item attributes sent from booking confirmation
 * and echoed back as line-item properties in the Checkout Webhook.
 */
export function buildBookingCartAttributes(input: {
  bookings: BookingDayEntry[];
  lineItemId: string;
  productType: string;
}): ShopifyCartAttribute[] {
  return [
    {
      key: BOOKING_PROPERTY_NAMES.BOOKING_DATES,
      value: formatBookingDates(input.bookings),
    },
    {
      key: BOOKING_PROPERTY_NAMES.LINE_ITEM_ID,
      value: input.lineItemId,
    },
    {
      key: BOOKING_PROPERTY_NAMES.PRODUCT_TYPE,
      value: input.productType,
    },
  ];
}

/**
 * Validates strict YYYY-MM-DD calendar date strings (e.g., rejects "not-a-date"
 * and impossible dates like "2026-02-30").
 */
function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Parses a `bookingDates` wire string back into per-day entries.
 * Returns an empty array if the string is blank or any entry lacks a valid date.
 */
export function parseBookingDates(
  rawBookingDates: string
): ParsedBookingDayEntry[] {
  if (!rawBookingDates.trim()) {
    return [];
  }

  const segments = rawBookingDates.split("|");
  const parsed: ParsedBookingDayEntry[] = [];

  for (const segment of segments) {
    const [rawDate, ...rawParks] = segment.split(",");
    const date = rawDate?.trim() ?? "";

    if (!date || !isValidIsoDate(date)) {
      return [];
    }

    const parks = rawParks.filter((park) => park.length > 0);
    parsed.push({
      date,
      parks,
      parkNames: parks.join(","),
    });
  }

  return parsed;
}

/**
 * Extracts and validates Booking Properties from Shopify line-item properties.
 * Returns `null` if required properties (`bookingDates`, `lineItemID`) are
 * missing, blank, or contain malformed date entries.
 */
export function extractBookingProperties(
  properties: ShopifyLineItemProperty[] | undefined | null
): ParsedBookingProperties | null {
  if (!Array.isArray(properties)) {
    return null;
  }

  const isNamedProperty = (
    item: unknown,
    name: string
  ): item is ShopifyLineItemProperty =>
    Boolean(
      item &&
        typeof item === "object" &&
        "name" in item &&
        (item as { name?: unknown }).name === name
    );

  const bookingDatesProperty = properties.find((item) =>
    isNamedProperty(item, BOOKING_PROPERTY_NAMES.BOOKING_DATES)
  );
  const lineItemProperty = properties.find((item) =>
    isNamedProperty(item, BOOKING_PROPERTY_NAMES.LINE_ITEM_ID)
  );
  const productTypeProperty = properties.find((item) =>
    isNamedProperty(item, BOOKING_PROPERTY_NAMES.PRODUCT_TYPE)
  );

  if (!bookingDatesProperty || !lineItemProperty) {
    return null;
  }

  const lineItemId =
    typeof lineItemProperty.value === "string"
      ? lineItemProperty.value.trim()
      : "";
  const rawBookingDates =
    typeof bookingDatesProperty.value === "string"
      ? bookingDatesProperty.value
      : "";

  if (!lineItemId || !rawBookingDates.trim()) {
    return null;
  }

  const bookings = parseBookingDates(rawBookingDates);
  if (bookings.length === 0) {
    return null;
  }

  const productType =
    typeof productTypeProperty?.value === "string"
      ? productTypeProperty.value
      : "";

  return {
    bookings,
    lineItemId,
    productType,
  };
}
