import { describe, expect, it } from "vitest";

import type { Booking } from "@/lib/schemas";
import { filterBookings } from "./filter-bookings";

function booking(overrides: Partial<Booking> = {}): Booking {
  return {
    id: "b1",
    petId: "pet-1",
    roomId: "room-1",
    checkIn: "2026-05-10",
    checkOut: "2026-05-15",
    status: "confirmed",
    notes: null,
    ...overrides,
  };
}

const ALL = {
  status: "all",
  roomId: "all",
  from: undefined,
  to: undefined,
} as const;

describe("filterBookings", () => {
  it("returns the full list unchanged (same order) when no filters are applied", () => {
    const bookings = [
      booking({ id: "a", checkIn: "2026-05-20" }),
      booking({ id: "b", checkIn: "2026-05-10" }),
      booking({ id: "c", checkIn: "2026-04-01" }),
    ];
    const result = filterBookings(bookings, ALL);
    expect(result).toEqual(bookings);
    expect(result.map((b) => b.id)).toEqual(["a", "b", "c"]);
  });

  it("filters by status only", () => {
    const bookings = [
      booking({ id: "a", status: "confirmed" }),
      booking({ id: "b", status: "cancelled" }),
      booking({ id: "c", status: "checked_in" }),
    ];
    const result = filterBookings(bookings, { ...ALL, status: "cancelled" });
    expect(result.map((b) => b.id)).toEqual(["b"]);
  });

  it("filters by room only", () => {
    const bookings = [
      booking({ id: "a", roomId: "room-1" }),
      booking({ id: "b", roomId: "room-2" }),
      booking({ id: "c", roomId: "room-1" }),
    ];
    const result = filterBookings(bookings, { ...ALL, roomId: "room-1" });
    expect(result.map((b) => b.id)).toEqual(["a", "c"]);
  });

  it("includes a booking whose check_out equals `from`, excludes earlier ones", () => {
    const bookings = [
      booking({
        id: "boundary",
        checkIn: "2026-05-01",
        checkOut: "2026-05-10",
      }),
      booking({ id: "before", checkIn: "2026-05-01", checkOut: "2026-05-09" }),
      booking({ id: "after", checkIn: "2026-05-11", checkOut: "2026-05-20" }),
    ];
    const result = filterBookings(bookings, { ...ALL, from: "2026-05-10" });
    expect(result.map((b) => b.id)).toEqual(["boundary", "after"]);
  });

  it("includes a booking whose check_in equals `to`, excludes later ones", () => {
    const bookings = [
      booking({
        id: "boundary",
        checkIn: "2026-05-10",
        checkOut: "2026-05-20",
      }),
      booking({ id: "after", checkIn: "2026-05-11", checkOut: "2026-05-20" }),
      booking({ id: "before", checkIn: "2026-05-01", checkOut: "2026-05-05" }),
    ];
    const result = filterBookings(bookings, { ...ALL, to: "2026-05-10" });
    expect(result.map((b) => b.id)).toEqual(["boundary", "before"]);
  });

  it("combines status, room, and date range", () => {
    const bookings = [
      booking({
        id: "match",
        status: "confirmed",
        roomId: "room-1",
        checkIn: "2026-05-05",
        checkOut: "2026-05-12",
      }),
      booking({
        id: "wrong-status",
        status: "cancelled",
        roomId: "room-1",
        checkIn: "2026-05-05",
        checkOut: "2026-05-12",
      }),
      booking({
        id: "wrong-room",
        status: "confirmed",
        roomId: "room-2",
        checkIn: "2026-05-05",
        checkOut: "2026-05-12",
      }),
      booking({
        id: "out-of-range",
        status: "confirmed",
        roomId: "room-1",
        checkIn: "2026-06-01",
        checkOut: "2026-06-10",
      }),
    ];
    const result = filterBookings(bookings, {
      status: "confirmed",
      roomId: "room-1",
      from: "2026-05-01",
      to: "2026-05-31",
    });
    expect(result.map((b) => b.id)).toEqual(["match"]);
  });

  it("returns an empty set for an inverted (from > to) range", () => {
    const bookings = [
      booking({ id: "a", checkIn: "2026-05-10", checkOut: "2026-05-15" }),
    ];
    const result = filterBookings(bookings, {
      ...ALL,
      from: "2026-05-20",
      to: "2026-05-01",
    });
    expect(result).toEqual([]);
  });
});
