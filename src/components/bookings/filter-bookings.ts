import type { Booking, BookingStatus } from "@/lib/schemas";

export interface BookingFilters {
  status: BookingStatus | "all";
  roomId: string; // room id, or "all"
  from: string | undefined; // yyyy-MM-dd
  to: string | undefined; // yyyy-MM-dd
}

/**
 * Filter bookings in memory, mirroring the SQL semantics of `listBookings`
 * (src/lib/queries.ts) so client-side filtering matches a server query exactly.
 *
 * Dates are ISO `yyyy-MM-dd` strings, which sort lexicographically the same as
 * chronologically, so plain string comparison is correct here.
 */
export function filterBookings(
  bookings: Booking[],
  { status, roomId, from, to }: BookingFilters,
): Booking[] {
  return bookings.filter((b) => {
    if (status !== "all" && b.status !== status) return false;
    if (roomId !== "all" && b.roomId !== roomId) return false;
    // bookings whose check_out >= from
    if (from && b.checkOut < from) return false;
    // bookings whose check_in <= to
    if (to && b.checkIn > to) return false;
    return true;
  });
}
