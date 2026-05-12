export const dynamic = "force-dynamic";

import { format } from "date-fns";
import { PageContainer } from "@/components/page-container";
import { RoomCard } from "@/components/rooms/room-card";
import { listRooms, listBookings, listPets } from "@/lib/queries";
import type { RoomTier } from "@/lib/schemas";

const TIER_ORDER: Record<RoomTier, number> = { villa: 0, suite: 1, kennel: 2 };

export default function RoomsPage() {
  const rooms = listRooms();
  const pets = new Map(listPets().map((p) => [p.id, p]));
  const bookings = listBookings();
  const today = format(new Date(), "yyyy-MM-dd");

  const currentByRoom = new Map<string, (typeof bookings)[number]>();
  for (const b of bookings) {
    if (
      b.status === "checked_in" &&
      b.checkIn <= today &&
      b.checkOut >= today
    ) {
      currentByRoom.set(b.roomId, b);
    }
  }

  const ordered = [...rooms].sort(
    (a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier],
  );

  return (
    <PageContainer
      title="Rooms"
      description="All 8 rooms — see which are occupied right now."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {ordered.map((room) => {
          const booking = currentByRoom.get(room.id);
          const pet = booking ? pets.get(booking.petId) : undefined;
          return (
            <RoomCard
              key={room.id}
              room={room}
              currentBooking={booking}
              pet={pet}
            />
          );
        })}
      </div>
    </PageContainer>
  );
}
