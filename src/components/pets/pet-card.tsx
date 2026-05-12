import Link from "next/link";
import type { Pet, Owner } from "@/lib/schemas";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PetPhoto } from "@/components/pets/pet-photo";

export function PetCard({
  pet,
  owner,
}: {
  pet: Pet;
  owner: Owner | undefined;
}) {
  const initials = pet.name.slice(0, 2).toUpperCase();

  return (
    <Link href={`/pets/${pet.id}`} className="group block">
      <Card className="h-full transition-shadow group-hover:shadow-md">
        <CardContent className="pt-6">
          <PetPhoto
            src={pet.photoUrl}
            alt={`Photo of ${pet.name}`}
            fallbackInitials={initials}
          />
          <div className="mt-3 space-y-1">
            <h3 className="text-foreground font-serif text-base leading-tight font-semibold">
              {pet.name}
            </h3>
            <p className="text-muted-foreground text-sm">{pet.breed}</p>
            {owner && (
              <p className="text-muted-foreground text-sm">
                Owner: {owner.name}
              </p>
            )}
            <div className="pt-1">
              <Badge variant="secondary">{pet.species}</Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
