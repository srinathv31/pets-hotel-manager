import Link from "next/link";
import { PlaneLanding } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import type { Booking, Pet, Owner, Room } from "@/lib/schemas";

interface ArrivalsCardProps {
  arrivals: Booking[];
  pets: Pet[];
  owners: Owner[];
  rooms: Room[];
}

export function ArrivalsCard({
  arrivals,
  pets,
  owners,
  rooms,
}: ArrivalsCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <PlaneLanding className="text-primary size-4" />
          <CardTitle>Arrivals today</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {arrivals.length === 0 ? (
          <Empty className="py-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <PlaneLanding />
              </EmptyMedia>
              <EmptyTitle>No arrivals today</EmptyTitle>
              <EmptyDescription>
                Quiet morning at the hotel — no guests checking in today.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="divide-border divide-y">
            {arrivals.map((booking) => {
              const pet = pets.find((p) => p.id === booking.petId);
              const owner = owners.find((o) => o.id === pet?.ownerId);
              const room = rooms.find((r) => r.id === booking.roomId);
              return (
                <li key={booking.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    {pet ? (
                      <Link
                        href={`/pets/${pet.id}`}
                        className="text-foreground text-sm font-medium underline-offset-4 hover:underline"
                      >
                        {pet.name}
                      </Link>
                    ) : (
                      <span className="text-foreground text-sm font-medium">
                        Unknown pet
                      </span>
                    )}
                    <p className="text-muted-foreground truncate text-xs">
                      {owner?.name ?? "—"} &middot; {room?.name ?? "—"}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
