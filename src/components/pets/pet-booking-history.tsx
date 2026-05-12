import { format, parseISO } from "date-fns";
import type { Booking } from "@/lib/schemas";
import { listRooms } from "@/lib/queries";
import { BookingStatusBadge } from "@/components/bookings/booking-status-badge";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";

export function PetBookingHistory({
  bookings,
  petName,
}: {
  bookings: Booking[];
  petName: string;
}) {
  const rooms = new Map(listRooms().map((r) => [r.id, r]));

  // Sorted by check_in DESC (queries.ts already does this, but defensive sort)
  const sorted = [...bookings].sort((a, b) =>
    b.checkIn.localeCompare(a.checkIn),
  );

  if (sorted.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No stays yet</EmptyTitle>
          <EmptyDescription>
            {`${petName} hasn't stayed with us yet.`}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="space-y-3">
      {sorted.map((booking) => {
        const room = rooms.get(booking.roomId);
        return (
          <div
            key={booking.id}
            className="border-border bg-card rounded-lg border p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-foreground font-medium">
                  {room?.name ?? "Unknown room"}
                </p>
                <p className="text-muted-foreground mt-0.5 text-sm">
                  {format(parseISO(booking.checkIn), "MMM d, yyyy")} &rarr;{" "}
                  {format(parseISO(booking.checkOut), "MMM d, yyyy")}
                </p>
                {booking.notes && (
                  <p className="text-muted-foreground mt-1 text-sm italic">
                    {booking.notes}
                  </p>
                )}
              </div>
              <BookingStatusBadge status={booking.status} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
