import { z } from "zod";
import { getDb } from "./db";
import {
  BookingSchema,
  PetSchema,
  OwnerSchema,
  RoomSchema,
  type Booking,
  type Pet,
  type Owner,
  type Room,
  type BookingStatus,
  type CreateBookingSchema,
  type CreatePetSchema,
  type UpdateBookingSchema,
} from "./schemas";

// Row-to-domain mappers (snake_case DB columns → camelCase domain objects)

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- raw SQLite row, columns known but not typed
function rowToBooking(row: any): Booking {
  return BookingSchema.parse({
    id: row.id,
    petId: row.pet_id,
    roomId: row.room_id,
    checkIn: row.check_in,
    checkOut: row.check_out,
    status: row.status,
    notes: row.notes ?? null,
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- raw SQLite row
function rowToPet(row: any): Pet {
  return PetSchema.parse({
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    species: row.species,
    breed: row.breed,
    notes: row.notes ?? null,
    photoUrl: row.photo_url ?? null,
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- raw SQLite row
function rowToOwner(row: any): Owner {
  return OwnerSchema.parse({
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- raw SQLite row
function rowToRoom(row: any): Room {
  return RoomSchema.parse({
    id: row.id,
    name: row.name,
    tier: row.tier,
    capacity: row.capacity,
  });
}

// ── Bookings ──────────────────────────────────────────────────────────────────

export function listBookings(filters?: {
  status?: BookingStatus;
  roomId?: string;
  from?: string;
  to?: string;
}): Booking[] {
  const db = getDb();
  const conditions: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- accumulating query params
  const params: any[] = [];

  if (filters?.status) {
    conditions.push("status = ?");
    params.push(filters.status);
  }
  if (filters?.roomId) {
    conditions.push("room_id = ?");
    params.push(filters.roomId);
  }
  if (filters?.from) {
    // bookings whose check_out >= from
    conditions.push("check_out >= ?");
    params.push(filters.from);
  }
  if (filters?.to) {
    // bookings whose check_in <= to
    conditions.push("check_in <= ?");
    params.push(filters.to);
  }

  const where =
    conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const sql = `SELECT * FROM bookings ${where} ORDER BY check_in DESC`;
  const rows = db.prepare(sql).all(...params);
  return rows.map(rowToBooking);
}

export function getBooking(id: string): Booking | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM bookings WHERE id = ?").get(id);
  return row ? rowToBooking(row) : null;
}

export function createBooking(
  input: z.infer<typeof CreateBookingSchema>,
): Booking {
  const db = getDb();
  const id = crypto.randomUUID() as string;
  db.prepare(
    `INSERT INTO bookings (id, pet_id, room_id, check_in, check_out, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.petId,
    input.roomId,
    input.checkIn,
    input.checkOut,
    input.status,
    input.notes ?? null,
  );
  return getBooking(id)!;
}

export function updateBooking(
  id: string,
  input: z.infer<typeof UpdateBookingSchema>,
): Booking | null {
  const db = getDb();
  const existing = getBooking(id);
  if (!existing) return null;

  const updated = { ...existing, ...input };
  db.prepare(
    `UPDATE bookings
     SET pet_id = ?, room_id = ?, check_in = ?, check_out = ?, status = ?, notes = ?
     WHERE id = ?`,
  ).run(
    updated.petId,
    updated.roomId,
    updated.checkIn,
    updated.checkOut,
    updated.status,
    updated.notes ?? null,
    id,
  );
  return getBooking(id);
}

export function deleteBooking(id: string): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM bookings WHERE id = ?").run(id);
  return result.changes > 0;
}

// ── Pets ──────────────────────────────────────────────────────────────────────

export function listPets(): Pet[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM pets").all();
  return rows.map(rowToPet);
}

export function getPet(id: string): Pet | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM pets WHERE id = ?").get(id);
  return row ? rowToPet(row) : null;
}

export function createPet(input: z.infer<typeof CreatePetSchema>): Pet {
  const db = getDb();
  const id = crypto.randomUUID() as string;
  db.prepare(
    `INSERT INTO pets (id, owner_id, name, species, breed, notes, photo_url)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.ownerId,
    input.name,
    input.species,
    input.breed,
    input.notes ?? null,
    null, // photo_url starts null; lazy fetch populates it later
  );
  return getPet(id)!;
}

// ── Owners ────────────────────────────────────────────────────────────────────

export function listOwners(): Owner[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM owners").all();
  return rows.map(rowToOwner);
}

export function getOwner(id: string): Owner | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM owners WHERE id = ?").get(id);
  return row ? rowToOwner(row) : null;
}

// ── Rooms ─────────────────────────────────────────────────────────────────────

export function listRooms(): Room[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM rooms").all();
  return rows.map(rowToRoom);
}
