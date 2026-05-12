import { listPets, listOwners } from "@/lib/queries";
import { ensurePetPhoto } from "@/lib/pet-photo";
import { PageContainer } from "@/components/page-container";
import { PetCard } from "@/components/pets/pet-card";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pets",
};

export default async function PetsPage() {
  const pets = listPets();
  const owners = new Map(listOwners().map((o) => [o.id, o]));
  const hydrated = await Promise.all(pets.map(ensurePetPhoto));

  return (
    <PageContainer
      title="Pets"
      description={`${hydrated.length} pet${hydrated.length !== 1 ? "s" : ""} registered`}
    >
      {hydrated.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No pets yet</EmptyTitle>
            <EmptyDescription>
              No pets have been registered at the hotel.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {hydrated.map((pet) => (
            <PetCard key={pet.id} pet={pet} owner={owners.get(pet.ownerId)} />
          ))}
        </div>
      )}
    </PageContainer>
  );
}
