import { type NextRequest } from "next/server";
import { z } from "zod";
import { jsonOk, jsonError } from "@/lib/api";
import { listBookings, createBooking } from "@/lib/queries";
import {
  BookingStatusSchema,
  IsoDateSchema,
  CreateBookingSchema,
} from "@/lib/schemas";

const BookingsQuerySchema = z.object({
  status: BookingStatusSchema.optional(),
  roomId: z.string().optional(),
  from: IsoDateSchema.optional(),
  to: IsoDateSchema.optional(),
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const rawParams = Object.fromEntries(searchParams.entries());

    const parsed = BookingsQuerySchema.safeParse(rawParams);
    if (!parsed.success) {
      return jsonError(
        "Invalid query parameters",
        400,
        z.flattenError(parsed.error),
      );
    }

    const bookings = listBookings(parsed.data);
    return jsonOk(bookings);
  } catch (error) {
    console.error("GET /api/bookings error:", error);
    return jsonError("Internal server error", 500);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = CreateBookingSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "Invalid booking payload",
        400,
        z.flattenError(parsed.error),
      );
    }

    // TODO: validate room availability

    const booking = createBooking(parsed.data);
    return jsonOk(booking, 201);
  } catch (error) {
    console.error("POST /api/bookings error:", error);
    return jsonError("Internal server error", 500);
  }
}
