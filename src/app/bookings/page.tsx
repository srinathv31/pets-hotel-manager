import type { Metadata } from "next";

import { listBookings, listRooms, listPets } from "@/lib/queries";

export const dynamic = "force-dynamic";
import { PageContainer } from "@/components/page-container";
import { BookingsDataTable } from "@/components/bookings/bookings-data-table";
import { NewBookingDialog } from "@/components/bookings/new-booking-dialog";

export const metadata: Metadata = {
  title: "Bookings",
};

export default async function BookingsPage() {
  const bookings = listBookings();
  const rooms = listRooms();
  const pets = listPets();

  return (
    <PageContainer
      title="Bookings"
      description={`${bookings.length} booking${bookings.length !== 1 ? "s" : ""}`}
      actions={<NewBookingDialog pets={pets} rooms={rooms} />}
    >
      <BookingsDataTable initialBookings={bookings} pets={pets} rooms={rooms} />
    </PageContainer>
  );
}
