import { format } from "date-fns";
import { BedDouble, PlaneLanding, PlaneTakeoff } from "lucide-react";
import { PageContainer } from "@/components/page-container";
import { StatCard } from "@/components/dashboard/stat-card";
import { ArrivalsCard } from "@/components/dashboard/arrivals-card";
import { DeparturesCard } from "@/components/dashboard/departures-card";
import { RecentBookingsTable } from "@/components/dashboard/recent-bookings-table";
import { listBookings, listPets, listOwners, listRooms } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const today = format(new Date(), "yyyy-MM-dd");

  const [allBookings, pets, owners, rooms] = await Promise.all([
    Promise.resolve(listBookings()),
    Promise.resolve(listPets()),
    Promise.resolve(listOwners()),
    Promise.resolve(listRooms()),
  ]);

  // Arrivals: check_in === today and status is confirmed or checked_in
  const arrivals = allBookings.filter(
    (b) =>
      b.checkIn === today &&
      (b.status === "confirmed" || b.status === "checked_in"),
  );

  // Departures: check_out === today and status is not cancelled
  const departures = allBookings.filter(
    (b) => b.checkOut === today && b.status !== "cancelled",
  );

  // Occupancy: distinct rooms with checked_in bookings
  const occupiedRoomIds = new Set(
    allBookings.filter((b) => b.status === "checked_in").map((b) => b.roomId),
  );
  const occupied = occupiedRoomIds.size;

  // Recent bookings: already ordered by check_in DESC from listBookings, take first 5
  const recentBookings = allBookings.slice(0, 5);

  return (
    <PageContainer
      title="Dashboard"
      description="A view of today's pet hotel activity."
    >
      {/* Stat cards row */}
      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          title="Arrivals today"
          value={String(arrivals.length)}
          caption={
            arrivals.length === 1
              ? "1 guest checking in"
              : `${arrivals.length} guests checking in`
          }
          icon={PlaneLanding}
        />
        <StatCard
          title="Departures today"
          value={String(departures.length)}
          caption={
            departures.length === 1
              ? "1 guest checking out"
              : `${departures.length} guests checking out`
          }
          icon={PlaneTakeoff}
        />
        <StatCard
          title="Occupancy"
          value={`${occupied} / ${rooms.length}`}
          caption="rooms currently occupied"
          icon={BedDouble}
        />
      </div>

      {/* Arrivals + Departures two-column section */}
      <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        <ArrivalsCard
          arrivals={arrivals}
          pets={pets}
          owners={owners}
          rooms={rooms}
        />
        <DeparturesCard
          departures={departures}
          pets={pets}
          owners={owners}
          rooms={rooms}
        />
      </div>

      {/* Recent bookings full-width */}
      <RecentBookingsTable
        bookings={recentBookings}
        pets={pets}
        owners={owners}
        rooms={rooms}
      />
    </PageContainer>
  );
}
