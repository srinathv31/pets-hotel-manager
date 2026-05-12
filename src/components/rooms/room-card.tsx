import Link from "next/link";
import { BedDouble } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Room, Booking, Pet, RoomTier } from "@/lib/schemas";

interface RoomCardProps {
  room: Room;
  currentBooking: Booking | undefined;
  pet: Pet | undefined;
}

const TIER_LABEL: Record<RoomTier, string> = {
  kennel: "Kennel",
  suite: "Suite",
  villa: "Villa",
};

// kennel = secondary, suite = outline, villa = default (terracotta/primary)
const TIER_BADGE_VARIANT: Record<
  RoomTier,
  "default" | "secondary" | "outline"
> = {
  kennel: "secondary",
  suite: "outline",
  villa: "default",
};

export function RoomCard({ room, currentBooking, pet }: RoomCardProps) {
  const isOccupied = Boolean(currentBooking && pet);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle>
            <h2 className="text-foreground font-serif text-lg font-semibold">
              {room.name}
            </h2>
          </CardTitle>
          <Badge variant={TIER_BADGE_VARIANT[room.tier]}>
            {TIER_LABEL[room.tier]}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {/* Capacity icon row */}
        <div className="text-muted-foreground flex items-center gap-1">
          {Array.from({ length: room.capacity }).map((_, i) => (
            <BedDouble key={i} className="size-4" aria-hidden="true" />
          ))}
          <span className="ml-1 text-xs">
            {room.capacity === 1 ? "1 pet" : `Up to ${room.capacity} pets`}
          </span>
        </div>

        {/* Occupancy line */}
        {isOccupied && currentBooking && pet ? (
          <p className="text-foreground text-sm">
            Currently hosting{" "}
            <Link
              href={`/pets/${pet.id}`}
              className="text-primary font-semibold underline-offset-2 hover:underline"
            >
              {pet.name}
            </Link>{" "}
            until {currentBooking.checkOut}
          </p>
        ) : (
          <div className="text-muted-foreground flex items-center gap-1.5 text-sm">
            <span
              className="bg-accent size-2 rounded-full"
              aria-hidden="true"
            />
            Available
          </div>
        )}
      </CardContent>
    </Card>
  );
}
