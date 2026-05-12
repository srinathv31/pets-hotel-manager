"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { BookingForm } from "@/components/bookings/booking-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Pet, Room } from "@/lib/schemas";

interface NewBookingDialogProps {
  pets: Pet[];
  rooms: Room[];
}

export function NewBookingDialog({ pets, rooms }: NewBookingDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          New booking
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New booking</DialogTitle>
          <DialogDescription>
            Reserve a room for a pet&apos;s stay.
          </DialogDescription>
        </DialogHeader>
        <BookingForm
          onSuccess={() => setOpen(false)}
          pets={pets}
          rooms={rooms}
        />
      </DialogContent>
    </Dialog>
  );
}
