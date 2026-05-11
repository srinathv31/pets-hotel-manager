/**
 * Pure data arrays for the seed script.
 * No logic here — only the canned data objects consumed by seed.ts.
 * Dates are injected by seed.ts using isoDate() to stay relative to today.
 */

import { format, addDays } from "date-fns";

export const today = new Date();

export function isoDate(offset: number): string {
  return format(addDays(today, offset), "yyyy-MM-dd");
}

// ── Owners (15) ───────────────────────────────────────────────────────────────

export const OWNERS = [
  {
    id: "owner-001",
    name: "Alice Hartman",
    email: "alice.hartman@gmail.com",
    phone: "+1-555-0101",
  },
  {
    id: "owner-002",
    name: "Ben Okafor",
    email: "ben.okafor@yahoo.com",
    phone: "+1-555-0102",
  },
  {
    id: "owner-003",
    name: "Carmen Reyes",
    email: "c.reyes@hotmail.com",
    phone: "+1-555-0103",
  },
  {
    id: "owner-004",
    name: "David Nguyen",
    email: "dnguyen@outlook.com",
    phone: "+1-555-0104",
  },
  {
    id: "owner-005",
    name: "Elena Petrova",
    email: "elena.p@protonmail.com",
    phone: "+1-555-0105",
  },
  {
    id: "owner-006",
    name: "Franklin Webb",
    email: "frankwebb@icloud.com",
    phone: "+1-555-0106",
  },
  {
    id: "owner-007",
    name: "Grace Liu",
    email: "grace.liu@gmail.com",
    phone: "+1-555-0107",
  },
  {
    id: "owner-008",
    name: "Hector Morales",
    email: "hector.morales@yahoo.com",
    phone: "+1-555-0108",
  },
  {
    id: "owner-009",
    name: "Ingrid Svenson",
    email: "ingrid.svenson@gmail.com",
    phone: "+1-555-0109",
  },
  {
    id: "owner-010",
    name: "James Park",
    email: "james.park@outlook.com",
    phone: "+1-555-0110",
  },
  {
    id: "owner-011",
    name: "Keiko Tanaka",
    email: "keiko.tanaka@icloud.com",
    phone: "+1-555-0111",
  },
  {
    id: "owner-012",
    name: "Lena Fischer",
    email: "lena.fischer@protonmail.com",
    phone: "+1-555-0112",
  },
  {
    id: "owner-013",
    name: "Marcus Bell",
    email: "marcusbell@gmail.com",
    phone: "+1-555-0113",
  },
  {
    id: "owner-014",
    name: "Nadia Chowdhury",
    email: "nadia.c@hotmail.com",
    phone: "+1-555-0114",
  },
  {
    id: "owner-015",
    name: "Oscar Lindgren",
    email: "oscar.lindgren@yahoo.com",
    phone: "+1-555-0115",
  },
] as const;

// ── Rooms (8: 4 kennel, 3 suite, 1 villa) ─────────────────────────────────────

export const ROOMS = [
  {
    id: "room-kennel-1",
    name: "The Doghouse",
    tier: "kennel" as const,
    capacity: 1,
  },
  {
    id: "room-kennel-2",
    name: "Kibble Cottage",
    tier: "kennel" as const,
    capacity: 1,
  },
  {
    id: "room-kennel-3",
    name: "Bone Bungalow",
    tier: "kennel" as const,
    capacity: 1,
  },
  {
    id: "room-kennel-4",
    name: "Snout Shack",
    tier: "kennel" as const,
    capacity: 1,
  },
  {
    id: "room-suite-1",
    name: "Whiskers Wing",
    tier: "suite" as const,
    capacity: 2,
  },
  {
    id: "room-suite-2",
    name: "Paw Palace",
    tier: "suite" as const,
    capacity: 2,
  },
  {
    id: "room-suite-3",
    name: "Tail Tower",
    tier: "suite" as const,
    capacity: 2,
  },
  {
    id: "room-villa-1",
    name: "The Grand Kennel",
    tier: "villa" as const,
    capacity: 4,
  },
] as const;

// ── Pets (30: ~18 dogs, ~10 cats, 2 other) ────────────────────────────────────
// photo_url is intentionally omitted — seed.ts inserts NULL per rule 13.

export const PETS = [
  // owner-001: 2 pets (dogs)
  {
    id: "pet-001",
    ownerId: "owner-001",
    name: "Biscuit",
    species: "dog" as const,
    breed: "Golden Retriever",
    notes: "Loves fetch. Will try to steal your sandwich.",
  },
  {
    id: "pet-002",
    ownerId: "owner-001",
    name: "Pepper",
    species: "dog" as const,
    breed: "Border Collie",
    notes: null,
  },
  // owner-002: 2 pets (dog + cat)
  {
    id: "pet-003",
    ownerId: "owner-002",
    name: "Duke",
    species: "dog" as const,
    breed: "Labrador Retriever",
    notes: null,
  },
  {
    id: "pet-004",
    ownerId: "owner-002",
    name: "Mochi",
    species: "cat" as const,
    breed: "Scottish Fold",
    notes: "Will only eat from a blue bowl. Allergic to chicken.",
  },
  // owner-003: 2 pets (cats)
  {
    id: "pet-005",
    ownerId: "owner-003",
    name: "Luna",
    species: "cat" as const,
    breed: "Siamese",
    notes: "Very vocal. Will tell you about her day.",
  },
  {
    id: "pet-006",
    ownerId: "owner-003",
    name: "Shadow",
    species: "cat" as const,
    breed: "Russian Blue",
    notes: null,
  },
  // owner-004: 3 pets (dogs)
  {
    id: "pet-007",
    ownerId: "owner-004",
    name: "Max",
    species: "dog" as const,
    breed: "German Shepherd",
    notes: null,
  },
  {
    id: "pet-008",
    ownerId: "owner-004",
    name: "Daisy",
    species: "dog" as const,
    breed: "Beagle",
    notes: "Nose leads the way. Please keep treats out of reach.",
  },
  {
    id: "pet-009",
    ownerId: "owner-004",
    name: "Rocky",
    species: "dog" as const,
    breed: "Boxer",
    notes: null,
  },
  // owner-005: 2 pets (dog + cat)
  {
    id: "pet-010",
    ownerId: "owner-005",
    name: "Cleo",
    species: "cat" as const,
    breed: "Maine Coon",
    notes: null,
  },
  {
    id: "pet-011",
    ownerId: "owner-005",
    name: "Bruno",
    species: "dog" as const,
    breed: "Rottweiler",
    notes: "Gentle giant. Afraid of balloons.",
  },
  // owner-006: 2 pets (dogs)
  {
    id: "pet-012",
    ownerId: "owner-006",
    name: "Bella",
    species: "dog" as const,
    breed: "French Bulldog",
    notes: null,
  },
  {
    id: "pet-013",
    ownerId: "owner-006",
    name: "Charlie",
    species: "dog" as const,
    breed: "Poodle",
    notes: null,
  },
  // owner-007: 2 pets (cat + dog)
  {
    id: "pet-014",
    ownerId: "owner-007",
    name: "Nala",
    species: "cat" as const,
    breed: "Bengal",
    notes: "Keeps trying to open the food cabinet.",
  },
  {
    id: "pet-015",
    ownerId: "owner-007",
    name: "Finn",
    species: "dog" as const,
    breed: "Husky",
    notes: null,
  },
  // owner-008: 2 pets (dogs)
  {
    id: "pet-016",
    ownerId: "owner-008",
    name: "Rex",
    species: "dog" as const,
    breed: "Doberman",
    notes: null,
  },
  {
    id: "pet-017",
    ownerId: "owner-008",
    name: "Rosie",
    species: "dog" as const,
    breed: "Cocker Spaniel",
    notes: null,
  },
  // owner-009: 2 pets (cat + rabbit)
  {
    id: "pet-018",
    ownerId: "owner-009",
    name: "Mittens",
    species: "cat" as const,
    breed: "Persian",
    notes: null,
  },
  {
    id: "pet-019",
    ownerId: "owner-009",
    name: "Thumper",
    species: "other" as const,
    breed: "Holland Lop Rabbit",
    notes: "Needs fresh hay twice daily. Thump means grumpy — give space.",
  },
  // owner-010: 2 pets (dogs)
  {
    id: "pet-020",
    ownerId: "owner-010",
    name: "Buddy",
    species: "dog" as const,
    breed: "Golden Retriever",
    notes: null,
  },
  {
    id: "pet-021",
    ownerId: "owner-010",
    name: "Ginger",
    species: "dog" as const,
    breed: "Irish Setter",
    notes: null,
  },
  // owner-011: 2 pets (cat + dog)
  {
    id: "pet-022",
    ownerId: "owner-011",
    name: "Yuki",
    species: "cat" as const,
    breed: "Japanese Bobtail",
    notes: null,
  },
  {
    id: "pet-023",
    ownerId: "owner-011",
    name: "Koda",
    species: "dog" as const,
    breed: "Akita",
    notes: "Dignified. Prefers silence.",
  },
  // owner-012: 2 pets (dog + parrot)
  {
    id: "pet-024",
    ownerId: "owner-012",
    name: "Loki",
    species: "dog" as const,
    breed: "Shiba Inu",
    notes: null,
  },
  {
    id: "pet-025",
    ownerId: "owner-012",
    name: "Polly",
    species: "other" as const,
    breed: "African Grey Parrot",
    notes:
      "Speaks full sentences. Will repeat everything you say. You have been warned.",
  },
  // owner-013: 2 pets (dogs)
  {
    id: "pet-026",
    ownerId: "owner-013",
    name: "Bear",
    species: "dog" as const,
    breed: "Newfoundland",
    notes: "Drools enthusiastically. Brings joy in large quantities.",
  },
  {
    id: "pet-027",
    ownerId: "owner-013",
    name: "Zoe",
    species: "dog" as const,
    breed: "Dalmatian",
    notes: null,
  },
  // owner-014: 1 pet (cat)
  {
    id: "pet-028",
    ownerId: "owner-014",
    name: "Simba",
    species: "cat" as const,
    breed: "Abyssinian",
    notes: null,
  },
  // owner-015: 2 pets (dog + cat)
  {
    id: "pet-029",
    ownerId: "owner-015",
    name: "Odin",
    species: "dog" as const,
    breed: "Norwegian Elkhound",
    notes: null,
  },
  {
    id: "pet-030",
    ownerId: "owner-015",
    name: "Freya",
    species: "cat" as const,
    breed: "Norwegian Forest Cat",
    notes: "Climbs everything. Currently undefeated.",
  },
] as const;

// ── Bookings (20) ─────────────────────────────────────────────────────────────
// Dates are functions so they stay relative to today on each seed run.
// Distribution:
//   ~6 past (checked_out), ~6 active (checked_in), ~6 upcoming (confirmed), 2 cancelled
// Special requirements:
//   - booking-007: check_in = today, status confirmed  (today's arrival)
//   - booking-012: check_out = today, status checked_in (today's departure)
//   - room-kennel-1 appears in booking-001, booking-009, booking-015 (3 disjoint past/future)

export function buildBookings() {
  return [
    // ── Past bookings (checked_out) ────────────────────────────────────────
    {
      id: "booking-001",
      petId: "pet-001",
      roomId: "room-kennel-1",
      checkIn: isoDate(-30),
      checkOut: isoDate(-25),
      status: "checked_out" as const,
      notes: null,
    },
    {
      id: "booking-002",
      petId: "pet-003",
      roomId: "room-kennel-2",
      checkIn: isoDate(-28),
      checkOut: isoDate(-22),
      status: "checked_out" as const,
      notes: "Please walk twice a day.",
    },
    {
      id: "booking-003",
      petId: "pet-007",
      roomId: "room-suite-1",
      checkIn: isoDate(-20),
      checkOut: isoDate(-15),
      status: "checked_out" as const,
      notes: null,
    },
    {
      id: "booking-004",
      petId: "pet-010",
      roomId: "room-suite-2",
      checkIn: isoDate(-18),
      checkOut: isoDate(-12),
      status: "checked_out" as const,
      notes: null,
    },
    {
      id: "booking-005",
      petId: "pet-012",
      roomId: "room-kennel-3",
      checkIn: isoDate(-14),
      checkOut: isoDate(-10),
      status: "checked_out" as const,
      notes: null,
    },
    {
      id: "booking-006",
      petId: "pet-019",
      roomId: "room-villa-1",
      checkIn: isoDate(-10),
      checkOut: isoDate(-6),
      status: "checked_out" as const,
      notes: "Rabbit — needs hay and fresh water.",
    },
    // ── Active bookings (checked_in) ───────────────────────────────────────
    {
      id: "booking-007",
      petId: "pet-002",
      roomId: "room-kennel-4",
      checkIn: isoDate(0), // TODAY's arrival — dashboard arrivals card
      checkOut: isoDate(4),
      status: "confirmed" as const,
      notes: null,
    },
    {
      id: "booking-008",
      petId: "pet-005",
      roomId: "room-suite-3",
      checkIn: isoDate(-3),
      checkOut: isoDate(3),
      status: "checked_in" as const,
      notes: "Prefers quiet environment.",
    },
    {
      id: "booking-009",
      petId: "pet-011",
      roomId: "room-kennel-1",
      checkIn: isoDate(-2),
      checkOut: isoDate(5),
      status: "checked_in" as const,
      notes: null,
    },
    {
      id: "booking-010",
      petId: "pet-016",
      roomId: "room-suite-1",
      checkIn: isoDate(-5),
      checkOut: isoDate(2),
      status: "checked_in" as const,
      notes: null,
    },
    {
      id: "booking-011",
      petId: "pet-020",
      roomId: "room-suite-2",
      checkIn: isoDate(-4),
      checkOut: isoDate(3),
      status: "checked_in" as const,
      notes: "Prefers morning walks.",
    },
    {
      id: "booking-012",
      petId: "pet-025",
      roomId: "room-villa-1",
      checkIn: isoDate(-5),
      checkOut: isoDate(0), // TODAY's departure — dashboard departures card
      status: "checked_in" as const,
      notes: "Keep away from mirrors. She argues with her reflection.",
    },
    // ── Upcoming bookings (confirmed) ──────────────────────────────────────
    {
      id: "booking-013",
      petId: "pet-008",
      roomId: "room-kennel-2",
      checkIn: isoDate(5),
      checkOut: isoDate(10),
      status: "confirmed" as const,
      notes: null,
    },
    {
      id: "booking-014",
      petId: "pet-014",
      roomId: "room-suite-3",
      checkIn: isoDate(7),
      checkOut: isoDate(14),
      status: "confirmed" as const,
      notes: null,
    },
    {
      id: "booking-015",
      petId: "pet-026",
      roomId: "room-kennel-1",
      checkIn: isoDate(10),
      checkOut: isoDate(15),
      status: "confirmed" as const,
      notes: "Big boy — needs extra space for his drool radius.",
    },
    {
      id: "booking-016",
      petId: "pet-023",
      roomId: "room-suite-1",
      checkIn: isoDate(8),
      checkOut: isoDate(13),
      status: "confirmed" as const,
      notes: null,
    },
    {
      id: "booking-017",
      petId: "pet-029",
      roomId: "room-kennel-3",
      checkIn: isoDate(12),
      checkOut: isoDate(18),
      status: "confirmed" as const,
      notes: null,
    },
    {
      id: "booking-018",
      petId: "pet-030",
      roomId: "room-suite-2",
      checkIn: isoDate(20),
      checkOut: isoDate(27),
      status: "confirmed" as const,
      notes: null,
    },
    // ── Cancelled ──────────────────────────────────────────────────────────
    {
      id: "booking-019",
      petId: "pet-013",
      roomId: "room-kennel-4",
      checkIn: isoDate(-8),
      checkOut: isoDate(-4),
      status: "cancelled" as const,
      notes: "Owner rescheduled.",
    },
    {
      id: "booking-020",
      petId: "pet-022",
      roomId: "room-suite-3",
      checkIn: isoDate(15),
      checkOut: isoDate(20),
      status: "cancelled" as const,
      notes: null,
    },
  ];
}
