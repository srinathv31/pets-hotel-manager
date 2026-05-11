# Phase P1 — QA pass 1

**No defects found. Phase P1 is ready to advance.**

**Counts:** 0 critical · 0 major · 0 minor (0 total).
**Recommendation:** ready to advance to P2.

P1 ships the data layer (SQLite schema, Zod schemas, DB client, migration runner, query helpers, idempotent seed). Every contract producer obligation in C1, C2, and C7 is satisfied; the workshop anchor (no overlap validation anywhere) holds; the seed is bit-identical across runs.

This phase is data-layer only — no UI routes or components are introduced, so the skill's visual-diff and Playwright-driven runtime steps are N/A. Runtime validation was performed against the seed script, query helpers, and SQLite introspection via `pnpm tsx`.

---

## Static checks

| Check                       | Result | Notes                                                                                                                    |
| --------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------ |
| `pnpm exec tsc --noEmit`    | PASS   | Zero diagnostics.                                                                                                        |
| `pnpm build`                | PASS   | Next 16.2.6 turbopack build compiles in ~1.5s; static page generation OK.                                                |
| `pnpm lint` (informational) | n/a    | 2 pre-existing P0-carryover errors in `src/components/ui/carousel.tsx` and `src/hooks/use-mobile.ts`. Zero errors in any `src/lib/*` file introduced by P1. Skill explicitly skips this command; per task instructions these pre-existing errors do not block P1. |

---

## Runtime / acceptance-criterion probes

### W1.1 — SQLite client, schema, Zod, query helpers

| Criterion                                                                                          | Result | Evidence                                                                                                                                     |
| -------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/schemas.ts` exports every symbol in C1                                                    | PASS   | Module exports `SpeciesSchema, RoomTierSchema, BookingStatusSchema, OwnerSchema, PetSchema, RoomSchema, IsoDateSchema, BookingSchema, CreateBookingSchema, CreatePetSchema, UpdateBookingSchema` plus inferred types. |
| `src/lib/db.ts` exports `getDb` / `resetDb` matching C2                                            | PASS   | Singleton pattern, lazy mkdir of `./data/`, WAL + `foreign_keys=ON`, calls `migrate()` on first access.                                       |
| `src/lib/migrate.ts` exports `migrate` matching C2                                                 | PASS   | Reads `src/lib/schema.sql` via `process.cwd()` and `db.exec`s it. Idempotent.                                                                  |
| `schema.sql` defines all four tables with correct columns                                          | PASS   | `PRAGMA table_info` confirms `owners(id,name,email,phone)`, `pets(id,owner_id,name,species,breed,notes,photo_url)`, `rooms(id,name,tier,capacity)`, `bookings(id,pet_id,room_id,check_in,check_out,status,notes)`. All columns snake_case. CHECK constraints on `species`, `tier`, `status` present. FK with `ON DELETE CASCADE` (pets→owners, bookings→pets) and `ON DELETE RESTRICT` (bookings→rooms) present. |
| Three indexes present                                                                              | PASS   | `idx_bookings_room_dates`, `idx_bookings_pet`, `idx_pets_owner` enumerated via `sqlite_master`.                                              |
| `queries.ts` exports every C7 function                                                             | PASS   | `listBookings, getBooking, createBooking, updateBooking, deleteBooking, listPets, getPet, createPet, listOwners, getOwner, listRooms` all exported. |
| `rm -rf data && getDb()` creates DB with empty tables, no errors                                   | PASS   | Cold bootstrap produces all 4 tables and 3 indexes.                                                                                          |
| Row mappers translate snake_case → camelCase                                                       | PASS   | `rowToBooking/Pet/Owner/Room` all parse through their Zod schema; round-trip confirmed for `pet_id→petId`, `check_in→checkIn`, `photo_url→photoUrl`, etc. |
| `listBookings` filter semantics                                                                    | PASS   | `from=today` returns only rows with `checkOut >= today` (13/20); `to=today` returns only rows with `checkIn <= today` (13/20); filters combine with AND. |
| `listBookings` ordering                                                                            | PASS   | Result ordered `check_in DESC` — first 3 check-ins are `2026-05-31, 2026-05-26, 2026-05-23`.                                                  |
| `get*` returns `null` on miss                                                                      | PASS   | `getBooking("nope") === null`, `getPet("nope") === null`, `getOwner("nope") === null`.                                                       |
| `deleteBooking` returns `boolean`                                                                  | PASS   | Returns `true` on first delete, `false` on second (typeof `boolean` both times).                                                              |
| `createBooking` / `createPet` generate UUIDs                                                       | PASS   | Generated IDs match `crypto.randomUUID()` shape; `createPet` initializes `photo_url = NULL` regardless of input.                              |
| No overlap-check anywhere                                                                          | PASS   | `grep -rni "overlap\|conflict\|availability\|isAvailable\|hasOverlap" src/` returns zero matches. Rule 9 and contract C8 held.                |
| No `src/lib/api.ts`                                                                                | PASS   | File does not exist (W2.1 owns it).                                                                                                            |
| No API routes added                                                                                | PASS   | `src/app/api/` does not exist.                                                                                                                 |
| TypeScript strict                                                                                  | PASS   | `tsc --noEmit` clean. The four `any` usages in `queries.ts` are intentional (raw SQLite row + accumulating query params) and each carries the required eslint-disable comment per rule 8. |

### W1.2 — Idempotent seed

| Criterion                                                                                          | Result | Evidence                                                                                                                                     |
| -------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm seed` runs to completion (<2s)                                                               | PASS   | Cold seed (no `data/`) and warm seed both complete in well under 2 seconds with the expected summary line.                                    |
| Running `pnpm seed` twice produces no errors / duplicates                                          | PASS   | Snapshot of bookings table before vs after re-seed is bit-identical (3202 chars, 20 rows, identical `booking-001`).                           |
| `pnpm seed:reset` deletes the file and re-seeds                                                    | PASS   | Output: `Reset: deleted ./data/pet-hotel.db` followed by `Seeded: 15 owners, 30 pets, 8 rooms, 20 bookings`.                                  |
| Row counts: owners=15, pets=30, rooms=8, bookings=20                                                | PASS   | `{ owners: 15, pets: 30, rooms: 8, bookings: 20 }` reported by `SELECT COUNT(*)` for each table.                                              |
| Room mix: 4 kennel, 3 suite, 1 villa                                                                | PASS   | `GROUP BY tier` returns `kennel:4, suite:3, villa:1`.                                                                                          |
| ≥1 booking with `check_in=today` and `status=confirmed`                                            | PASS   | `booking-007` (pet-002, room-kennel-4) — exactly 1 today-arrival.                                                                              |
| ≥1 booking with `check_out=today` and `status=checked_in`                                          | PASS   | `booking-012` (pet-025, room-villa-1) — exactly 1 today-departure.                                                                             |
| ≥3 rooms with multiple bookings on disjoint dates                                                  | PASS   | 4 rooms have 3 bookings each, 4 more rooms have 2 each. `room-kennel-1` example: `[2026-04-11..04-16], [2026-05-09..05-16], [2026-05-21..05-26]` — clearly disjoint. |
| All `pets.photo_url IS NULL` after seed (rule 13)                                                  | PASS   | `SELECT COUNT(*) FROM pets WHERE photo_url IS NOT NULL` returns 0.                                                                             |
| No imports from `src/app/`                                                                          | PASS   | `seed.ts` and `seed-data.ts` import only from `node:fs`, `date-fns`, and sibling `./db`, `./seed-data`.                                       |
| No overlap validation in seed                                                                       | PASS   | `seed-data.ts` is purely declarative; no validation logic.                                                                                     |
| `pnpm typecheck` / `pnpm lint` clean for these files                                                | PASS   | No diagnostics or lint errors originate from `seed.ts` or `seed-data.ts`.                                                                     |

---

## Integration-seam probes

| Contract | Producer in P1 | Probe                                                                                                                                                                                                                                                                                                  | Result |
| -------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| **C1**   | W1.1           | All required schemas/types exported under canonical names. `OwnerSchema` rejects bad email, accepts good. `PetSchema` rejects bad URL, accepts good or `null` for `photoUrl`. `IsoDateSchema` accepts `YYYY-MM-DD`. `CreatePetSchema` strips `id` + `photoUrl`. `UpdateBookingSchema` makes all fields optional. | PASS — see Note 1 about Zod-4 stylistic detail. |
| **C2**   | W1.1           | `getDb()` is a singleton that lazily creates `./data/`, opens the DB at the env-configurable path, applies `migrate()`. `resetDb()` closes and nulls the singleton. `migrate()` reads `src/lib/schema.sql` and `db.exec`s it. All idempotent.                                                            | PASS   |
| **C7**   | W1.1           | All eleven helpers exported with the C7 signatures. Filters, ordering, `null` on miss, `boolean` on delete, snake↔camel mapping, UUID generation, NULL `photo_url` on `createPet` all verified at runtime against the seeded DB.                                                                          | PASS   |
| **C8**   | (workshop anchor) | The literal string `// TODO: validate room availability` does **not** appear anywhere yet, and no overlap-check helper exists in `queries.ts` or elsewhere. C8 belongs to W2.1; P1 must not pre-empt it, and does not. `grep` confirms 0 occurrences in `src/`.                                          | PASS   |

### Note 1 — Zod-4 stylistic detail (informational, not a defect)

Contracts.md C1 spells the email/url fields as `z.string().email()` and `z.string().url()`. The implementation uses the equivalent Zod 4 top-level shortcuts `z.email()` and `z.url()`. Behavior, inferred TypeScript type, and validation semantics are identical (both methods are present and supported in zod@4.4.3, confirmed at runtime). This is not a contract break — downstream consumers (P2 API handlers, P4 UI) cannot distinguish between the two forms — but if strict literal contract fidelity matters for the workshop teaching material, a fix-pass could trivially align them. Recording here for transparency; not raising as a defect.

---

## Visual diff vs design source

N/A — P1 produces no UI surfaces. Visual diff begins in P3 (app shell) and is fully exercised in P4.

---

## Summary

Phase P1 is clean. Every acceptance criterion across W1.1 and W1.2 passes at the source-code level and at runtime. The contract surfaces (C1 / C2 / C7) are honored verbatim with one harmless stylistic equivalence noted above. The workshop anchor (C8 / rule 9) is intact — no overlap validation exists yet, leaving room for W2.1 to plant the `// TODO` and the live session to implement it. The seed is bit-identical across runs, dates shift relative to today as designed, and all pets ship with `photo_url = NULL` for the lazy-fetch pattern in W2.2.

**Ready to advance to P2.**
