# W1.2 — Idempotent seed script

**Phase:** P1
**Depends on:** W1.1
**Parallel-safe within phase:** no

## Goal

Produce a seed script that fills the database with realistic, interesting demo data and is fully idempotent. After this item, `pnpm seed` produces the same state every time, `pnpm seed:reset` blows away the DB and re-seeds, and the dashboard will have things to show in P4.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rule 12 — idempotent; rule 13 — seed leaves `photo_url` NULL)
- `docs/redesign/contracts.md` (C1 — types, C2 — db client)
- `src/lib/schema.sql` (table shape from W1.1)
- `src/lib/queries.ts` (use `createX` helpers OR write inserts directly — both fine)
- The "Seed data" section of the build spec (15 owners, 30 pets, 8 rooms, 20 bookings)

## Files this item creates / edits

- `src/lib/seed.ts` (create)
- `src/lib/seed-data.ts` (create — pure data arrays, separated from logic for readability)

## Implementation notes

### Strategy

The script is a Node script run via `tsx`. It accepts one optional flag, `--reset`. Behavior:

- **Default (`pnpm seed`)**: open the DB, **wipe all four tables in dependency order** (`bookings`, `pets`, `owners`, `rooms` — FKs delete-cascade where appropriate but explicit deletes keep it predictable), then insert the canned data. The "wipe + reinsert" pattern _is_ the idempotency guarantee — re-running produces the same rows with the same IDs.
- **With `--reset`**: additionally delete the SQLite file on disk before opening. This is for participants who somehow corrupted their schema and want a hard reset.

To get stable IDs across runs, **do not call `crypto.randomUUID()`** in the seed. Use deterministic IDs like `owner-001`, `pet-013`, `room-suite-1`, `booking-007`. This makes the seed data debuggable and lets workshop docs reference specific rows by ID if needed.

### Date strategy

The seed must produce bookings spread across **past, present, and future relative to today**. Use `date-fns` (already installed) and build dates relative to a reference "today":

```ts
import { format, addDays, subDays } from "date-fns";

const today = new Date();
const isoDate = (offset: number) =>
  format(addDays(today, offset), "yyyy-MM-dd");
```

Then construct bookings like:

```ts
{ id: "booking-001", petId: "pet-001", roomId: "room-kennel-1",
  checkIn: isoDate(-14), checkOut: isoDate(-10), status: "checked_out", notes: null },
```

Yes, "idempotent" + "relative to today" appear to conflict. They don't — the seed is idempotent in the sense that running it twice in a row gives the same DB state. The dates shifting day-over-day is desired, because the dashboard's "today's arrivals" needs to actually have arrivals on the day of the workshop.

### Data shape

**Owners (15)** — varied realistic names. Mix of email providers. Phone numbers in any consistent format (e.g. `+1-555-0123`).

**Rooms (8)** — exactly: 4 kennel, 3 suite, 1 villa. Playful names. Suggested:

```
room-kennel-1   "The Doghouse"        kennel  capacity 1
room-kennel-2   "Kibble Cottage"      kennel  capacity 1
room-kennel-3   "Bone Bungalow"       kennel  capacity 1
room-kennel-4   "Snout Shack"         kennel  capacity 1
room-suite-1   "Whiskers Wing"       suite   capacity 2
room-suite-2   "Paw Palace"          suite   capacity 2
room-suite-3   "Tail Tower"          suite   capacity 2
room-villa-1   "The Grand Kennel"    villa   capacity 4
```

**Pets (30)** — distribute across the 15 owners (some own one pet, some own two or three). Aim for ~18 dogs, ~10 cats, 2 "other" (one rabbit, one parrot — give them flavor in `notes`). Realistic breeds. `notes` can be empty for many pets, with quirky one-liners on a few ("Will only eat from a blue bowl. Allergic to chicken.").

**Bookings (20)** — distribute across past, present, future:

- ~6 in the past (`status: "checked_out"`, dates in `[-30, -3]`)
- ~6 active right now (`status: "checked_in"`, `check_in` in `[-5, 0]`, `check_out` in `[1, 7]`)
- ~6 upcoming (`status: "confirmed"`, dates in `[1, 30]`)
- ~2 cancelled, sprinkled in
- **At least 3 bookings must share a room on different (non-overlapping) dates** — this makes filtering by room interesting and gives the live demo something to chew on
- Today's arrivals: at least 1 booking with `check_in === isoDate(0)` and `status: "confirmed"` so the dashboard's arrivals card is non-empty
- Today's departures: at least 1 booking with `check_out === isoDate(0)` and `status: "checked_in"` so the departures card is non-empty

### Logging

The script should log a one-line summary at the end:

```
Seeded: 15 owners, 30 pets, 8 rooms, 20 bookings (3 active today)
```

If `--reset` was passed, log it:

```
Reset: deleted ./data/pet-hotel.db
```

### Wiring

The script's `main()` runs unconditionally at the bottom:

```ts
async function main() {
  if (process.argv.includes("--reset")) {
    // delete the file
  }
  const db = getDb();
  // wipe + insert in a transaction
  // log summary
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

Use `db.transaction(() => { ... })()` to wrap the wipe + insert so it's atomic.

## Acceptance criteria

- [ ] `pnpm seed` runs to completion in under 2s on a clean DB
- [ ] Running `pnpm seed` twice in a row produces no errors and no duplicate rows
- [ ] `pnpm seed:reset` deletes `./data/pet-hotel.db`, re-seeds, and produces the same row counts
- [ ] After seeding, querying `SELECT COUNT(*) FROM owners, pets, rooms, bookings` (joined separately) returns 15, 30, 8, 20
- [ ] At least 1 booking has `check_in = today` (status `confirmed`) and at least 1 has `check_out = today` (status `checked_in`)
- [ ] At least 3 bookings share a `room_id` on disjoint date ranges (verified by a quick `SELECT room_id, COUNT(*) FROM bookings GROUP BY room_id HAVING COUNT(*) >= 3`)
- [ ] Pet `photo_url` is `NULL` for all 30 pets after seed (lazy-fetch, per rule 13)
- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes

## Out of scope

- Do **not** fetch pet photos in the seed — they are lazy-fetched on first read by W2.2
- Do **not** introduce a "real" migration system. Single `schema.sql` is the contract.
- Do **not** add any kind of overlap validation when constructing the seed data — overlapping bookings are fine in the data; the API just doesn't reject them yet
- Do **not** import from `src/app/...` — seed is a Node script, not Next.js code
