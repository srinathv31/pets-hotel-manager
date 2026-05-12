import { notFound } from "next/navigation";

import { BookingStatusBadge } from "@/components/bookings/booking-status-badge";
import { EditBookingForm } from "@/components/bookings/edit-booking-form";
import { PageContainer } from "@/components/page-container";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getBooking,
  getOwner,
  getPet,
  listPets,
  listRooms,
} from "@/lib/queries";
import { format, parseISO } from "date-fns";

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const booking = getBooking(id);
  if (!booking) notFound();

  const [pets, rooms] = [listPets(), listRooms()];
  const pet = getPet(booking.petId);
  const owner = pet ? getOwner(pet.ownerId) : null;
  const room = rooms.find((r) => r.id === booking.roomId);

  const pageTitle = pet
    ? `Booking — ${pet.name}`
    : `Booking ${booking.id.slice(0, 8)}`;

  return (
    <PageContainer title={pageTitle}>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[1fr_320px]">
        {/* Left column: booking summary + edit form */}
        <div className="space-y-6">
          {/* Summary card */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
              <CardTitle>Booking summary</CardTitle>
              <BookingStatusBadge status={booking.status} />
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Check-in</p>
                <p className="text-foreground font-medium">
                  {format(parseISO(booking.checkIn), "MMM d, yyyy")}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Check-out</p>
                <p className="text-foreground font-medium">
                  {format(parseISO(booking.checkOut), "MMM d, yyyy")}
                </p>
              </div>
              {room && (
                <div className="col-span-2">
                  <p className="text-muted-foreground">Room</p>
                  <p className="text-foreground font-medium">
                    {room.name}{" "}
                    <span className="text-muted-foreground capitalize">
                      ({room.tier})
                    </span>
                  </p>
                </div>
              )}
              {booking.notes && (
                <div className="col-span-2">
                  <p className="text-muted-foreground">Notes</p>
                  <p className="text-foreground">{booking.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Edit form */}
          <div>
            <h2 className="text-foreground mb-4 font-serif text-xl font-semibold">
              Edit booking
            </h2>
            <EditBookingForm booking={booking} pets={pets} rooms={rooms} />
          </div>
        </div>

        {/* Right column: pet info */}
        {pet && (
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Pet info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Name</p>
                  <p className="text-foreground font-medium">{pet.name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Species</p>
                  <p className="text-foreground capitalize">{pet.species}</p>
                </div>
                {pet.breed && (
                  <div>
                    <p className="text-muted-foreground">Breed</p>
                    <p className="text-foreground">{pet.breed}</p>
                  </div>
                )}
                {pet.notes && (
                  <div>
                    <p className="text-muted-foreground">Notes</p>
                    <p className="text-foreground">{pet.notes}</p>
                  </div>
                )}
                {owner && (
                  <div className="border-border border-t pt-3">
                    <p className="text-muted-foreground mb-2 font-medium">
                      Owner
                    </p>
                    <p className="text-foreground font-medium">{owner.name}</p>
                    <p className="text-muted-foreground">{owner.phone}</p>
                    <a
                      href={`mailto:${owner.email}`}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      {owner.email}
                    </a>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
