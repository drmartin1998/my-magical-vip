import type { NextRequest } from "next/server";
import { createAppointment } from "@/lib/appointments";
import { createBlackoutDate } from "@/lib/blackout";
import { MULTI_PASS_PRODUCT_TYPE } from "@/lib/booking-properties";
import prisma from "@/lib/prisma";
import {
  parseCheckoutWebhookPayload,
  verifyShopifyWebhookSignature,
} from "@/lib/shopify-webhook";

const BLACKOUT_APPOINTMENT_THRESHOLD = 3;

export async function POST(request: NextRequest): Promise<Response> {
  try {
    const body = await request.text();
    const hmacHeader = request.headers.get("X-Shopify-Hmac-Sha256");
    const secret = process.env.SHOPIFY_HOOK_HMAC;

    if (!secret) {
      console.error("SHOPIFY_HOOK_HMAC environment variable not set");
      return Response.json(
        { error: "Invalid webhook signature" },
        { status: 401 }
      );
    }

    if (!verifyShopifyWebhookSignature(body, hmacHeader, secret)) {
      console.error("Invalid webhook signature");
      return Response.json(
        { error: "Invalid webhook signature" },
        { status: 401 }
      );
    }

    const parsed = parseCheckoutWebhookPayload(body);
    if (!parsed.ok) {
      console.error(`Invalid checkout webhook payload: ${parsed.error}`);
      return Response.json({ error: parsed.error }, { status: 400 });
    }

    const { shopifyOrderId, lineItemId, productType, bookings } = parsed.data;

    for (const booking of bookings) {
      try {
        await createAppointment(
          shopifyOrderId,
          lineItemId,
          booking.date,
          booking.parkNames,
          productType
        );

        if (productType !== MULTI_PASS_PRODUCT_TYPE) {
          const appointmentsByDay = await prisma.appointment.findMany({
            where: {
              date: {
                equals: new Date(booking.date),
              },
            },
          });

          if (appointmentsByDay.length >= BLACKOUT_APPOINTMENT_THRESHOLD) {
            try {
              await createBlackoutDate(booking.date);
            } catch (error) {
              console.error(
                `Error creating blackout date for ${booking.date}:`,
                error
              );
            }
          }
        }
      } catch (error) {
        console.error(`Error processing booking for ${booking.date}:`, error);
      }
    }

    return Response.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Error processing webhook:", error);
    return Response.json(
      { error: "Failed to process webhook" },
      { status: 500 }
    );
  }
}
