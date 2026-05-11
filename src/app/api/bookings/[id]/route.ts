import { z } from "zod";
import { jsonOk, jsonError } from "@/lib/api";
import { getBooking, updateBooking, deleteBooking } from "@/lib/queries";
import { UpdateBookingSchema } from "@/lib/schemas";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const booking = getBooking(id);
    if (!booking) return jsonError("Booking not found", 404);
    return jsonOk(booking);
  } catch (error) {
    console.error("GET /api/bookings/[id] error:", error);
    return jsonError("Internal server error", 500);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = UpdateBookingSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "Invalid booking payload",
        400,
        z.flattenError(parsed.error),
      );
    }

    // TODO: validate room availability

    const booking = updateBooking(id, parsed.data);
    if (!booking) return jsonError("Booking not found", 404);
    return jsonOk(booking);
  } catch (error) {
    console.error("PATCH /api/bookings/[id] error:", error);
    return jsonError("Internal server error", 500);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const deleted = deleteBooking(id);
    if (!deleted) return jsonError("Booking not found", 404);
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("DELETE /api/bookings/[id] error:", error);
    return jsonError("Internal server error", 500);
  }
}
