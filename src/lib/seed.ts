/**
 * Idempotent seed script for the Pet Hotel demo database.
 *
 * Usage:
 *   pnpm seed           — wipe all rows and reinsert canned data
 *   pnpm seed:reset     — delete the DB file, then seed from scratch
 *
 * Run via tsx (Node, not Next.js). Do NOT import from src/app/.
 */

import { existsSync, rmSync } from "node:fs";
import { getDb, resetDb } from "./db";
import { OWNERS, ROOMS, PETS, buildBookings } from "./seed-data";

const DB_PATH = process.env.PET_HOTEL_DB ?? "./data/pet-hotel.db";

async function main() {
  const isReset = process.argv.includes("--reset");

  if (isReset) {
    if (existsSync(DB_PATH)) {
      // Close any open connection before deleting
      resetDb();
      rmSync(DB_PATH);
      console.log(`Reset: deleted ${DB_PATH}`);
    }
  }

  const db = getDb();

  const bookings = buildBookings();

  // Wipe all tables in dependency order, then reinsert — this IS the idempotency guarantee.
  db.transaction(() => {
    // Delete in reverse FK dependency order
    db.prepare("DELETE FROM bookings").run();
    db.prepare("DELETE FROM pets").run();
    db.prepare("DELETE FROM owners").run();
    db.prepare("DELETE FROM rooms").run();

    // Insert owners
    const insertOwner = db.prepare(
      "INSERT INTO owners (id, name, email, phone) VALUES (?, ?, ?, ?)",
    );
    for (const owner of OWNERS) {
      insertOwner.run(owner.id, owner.name, owner.email, owner.phone);
    }

    // Insert rooms
    const insertRoom = db.prepare(
      "INSERT INTO rooms (id, name, tier, capacity) VALUES (?, ?, ?, ?)",
    );
    for (const room of ROOMS) {
      insertRoom.run(room.id, room.name, room.tier, room.capacity);
    }

    // Insert pets — photo_url is always NULL (lazy fetch per rule 13)
    const insertPet = db.prepare(
      "INSERT INTO pets (id, owner_id, name, species, breed, notes, photo_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    for (const pet of PETS) {
      insertPet.run(
        pet.id,
        pet.ownerId,
        pet.name,
        pet.species,
        pet.breed,
        pet.notes ?? null,
        null, // photo_url — lazy fetch on first read (W2.2)
      );
    }

    // Insert bookings
    const insertBooking = db.prepare(
      "INSERT INTO bookings (id, pet_id, room_id, check_in, check_out, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    for (const booking of bookings) {
      insertBooking.run(
        booking.id,
        booking.petId,
        booking.roomId,
        booking.checkIn,
        booking.checkOut,
        booking.status,
        booking.notes ?? null,
      );
    }
  })();

  // Count active bookings (checked_in + confirmed with today's check-in)
  const activeToday = bookings.filter(
    (b) => b.status === "checked_in" || b.status === "confirmed",
  ).length;

  console.log(
    `Seeded: ${OWNERS.length} owners, ${PETS.length} pets, ${ROOMS.length} rooms, ${bookings.length} bookings (${activeToday} active today)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
