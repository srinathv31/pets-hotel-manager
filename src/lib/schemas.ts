import { z } from "zod";

export const SpeciesSchema = z.enum(["dog", "cat", "other"]);
export type Species = z.infer<typeof SpeciesSchema>;

export const RoomTierSchema = z.enum(["kennel", "suite", "villa"]);
export type RoomTier = z.infer<typeof RoomTierSchema>;

export const BookingStatusSchema = z.enum([
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
]);
export type BookingStatus = z.infer<typeof BookingStatusSchema>;

export const OwnerSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  email: z.email(),
  phone: z.string().min(1),
});
export type Owner = z.infer<typeof OwnerSchema>;

export const PetSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  name: z.string().min(1),
  species: SpeciesSchema,
  breed: z.string().min(1),
  notes: z.string().nullable(),
  photoUrl: z.url().nullable(),
});
export type Pet = z.infer<typeof PetSchema>;

export const RoomSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  tier: RoomTierSchema,
  capacity: z.number().int().positive(),
});
export type Room = z.infer<typeof RoomSchema>;

// Dates are ISO-8601 calendar dates (YYYY-MM-DD), not full timestamps.
export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const BookingSchema = z.object({
  id: z.string(),
  petId: z.string(),
  roomId: z.string(),
  checkIn: IsoDateSchema,
  checkOut: IsoDateSchema,
  status: BookingStatusSchema,
  notes: z.string().nullable(),
});
export type Booking = z.infer<typeof BookingSchema>;

// Input schemas (no id; for POST)
export const CreateBookingSchema = BookingSchema.omit({ id: true });
export const CreatePetSchema = PetSchema.omit({ id: true, photoUrl: true });

// Patch schemas (every field optional)
export const UpdateBookingSchema = CreateBookingSchema.partial();
