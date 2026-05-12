import Link from "next/link";
import { format, parseISO } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import { BookOpen } from "lucide-react";
import { BookingStatusBadge } from "@/components/bookings/booking-status-badge";
import type { Booking, Pet, Owner, Room } from "@/lib/schemas";

interface RecentBookingsTableProps {
  bookings: Booking[];
  pets: Pet[];
  owners: Owner[];
  rooms: Room[];
}

export function RecentBookingsTable({
  bookings,
  pets,
  owners,
  rooms,
}: RecentBookingsTableProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <BookOpen className="text-primary size-4" />
          <CardTitle>Recent bookings</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {bookings.length === 0 ? (
          <Empty className="py-8">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BookOpen />
              </EmptyMedia>
              <EmptyTitle>No bookings yet</EmptyTitle>
              <EmptyDescription>
                Create a booking to see it listed here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-border border-b text-left">
                  <th className="text-muted-foreground pr-4 pb-3 font-medium">
                    Pet
                  </th>
                  <th className="text-muted-foreground pr-4 pb-3 font-medium">
                    Owner
                  </th>
                  <th className="text-muted-foreground pr-4 pb-3 font-medium">
                    Room
                  </th>
                  <th className="text-muted-foreground pr-4 pb-3 font-medium">
                    Check-in
                  </th>
                  <th className="text-muted-foreground pr-4 pb-3 font-medium">
                    Check-out
                  </th>
                  <th className="text-muted-foreground pb-3 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => {
                  const pet = pets.find((p) => p.id === booking.petId);
                  const owner = owners.find((o) => o.id === pet?.ownerId);
                  const room = rooms.find((r) => r.id === booking.roomId);
                  return (
                    <tr
                      key={booking.id}
                      className="border-border border-b last:border-0"
                    >
                      <td className="py-3 pr-4">
                        {pet ? (
                          <Link
                            href={`/pets/${pet.id}`}
                            className="text-foreground font-medium underline-offset-4 hover:underline"
                          >
                            {pet.name}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="text-muted-foreground py-3 pr-4">
                        {owner?.name ?? "—"}
                      </td>
                      <td className="text-muted-foreground py-3 pr-4">
                        {room?.name ?? "—"}
                      </td>
                      <td className="text-muted-foreground py-3 pr-4">
                        {format(parseISO(booking.checkIn), "MMM d, yyyy")}
                      </td>
                      <td className="text-muted-foreground py-3 pr-4">
                        {format(parseISO(booking.checkOut), "MMM d, yyyy")}
                      </td>
                      <td className="py-3">
                        <BookingStatusBadge status={booking.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
