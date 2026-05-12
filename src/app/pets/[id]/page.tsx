import { notFound } from "next/navigation";
import { getPet, getOwner, listBookings } from "@/lib/queries";
import { ensurePetPhoto } from "@/lib/pet-photo";
import { PageContainer } from "@/components/page-container";
import { PetPhoto } from "@/components/pets/pet-photo";
import { PetBookingHistory } from "@/components/pets/pet-booking-history";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function PetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const rawPet = getPet(id);
  if (!rawPet) notFound();

  const pet = await ensurePetPhoto(rawPet);
  const owner = getOwner(pet.ownerId);
  const bookings = listBookings().filter((b) => b.petId === id);

  const initials = pet.name.slice(0, 2).toUpperCase();
  const speciesLabel = pet.breed
    ? `${pet.breed} (${pet.species})`
    : pet.species;

  return (
    <PageContainer title={pet.name} description={speciesLabel}>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[320px_1fr]">
        {/* Left column: photo + details + owner */}
        <div className="space-y-6">
          <PetPhoto
            src={pet.photoUrl}
            alt={`Photo of ${pet.name}`}
            fallbackInitials={initials}
          />

          {/* Species / breed badges */}
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{pet.species}</Badge>
            {pet.breed && <Badge variant="outline">{pet.breed}</Badge>}
          </div>

          {/* Notes */}
          {pet.notes && (
            <p className="text-muted-foreground text-sm">{pet.notes}</p>
          )}

          {/* Owner card */}
          {owner && (
            <Card>
              <CardHeader>
                <CardTitle>Owner</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <p className="text-foreground font-medium">{owner.name}</p>
                <p className="text-muted-foreground text-sm">{owner.phone}</p>
                <a
                  href={`mailto:${owner.email}`}
                  className="text-primary text-sm underline-offset-4 hover:underline"
                >
                  {owner.email}
                </a>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column: booking history */}
        <div>
          <h2 className="text-foreground mb-4 font-serif text-xl font-semibold">
            Booking history
          </h2>
          <PetBookingHistory bookings={bookings} petName={pet.name} />
        </div>
      </div>
    </PageContainer>
  );
}
