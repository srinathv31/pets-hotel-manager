# W1.1 — SQLite client, schema, Zod, and query helpers

**Phase:** P1
**Depends on:** W0.1
**Parallel-safe within phase:** no (W1.2 depends on this)

## Goal

Build the data layer that everything downstream depends on. After this item, types, Zod schemas, the DB client, the migration runner, and basic query helpers all exist. A throwaway `pnpm tsx -e "import('./src/lib/db').then(m => m.getDb())"` call should successfully open the DB and create empty tables.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 4, 5, 8, 12, 13)
- `docs/redesign/contracts.md` (C1, C2, C7 — this item produces all three)
- The "Domain model" section of the build spec (in conversation history if available, otherwise reconstruct from C1)

## Files this item creates / edits

- `src/lib/schemas.ts` (create — exports per C1)
- `src/lib/db.ts` (create — exports per C2)
- `src/lib/migrate.ts` (create — exports per C2)
- `src/lib/schema.sql` (create — raw SQL)
- `src/lib/queries.ts` (create — exports per C7)
- `src/lib/api.ts` (do **NOT** create here — it's a P2 deliverable. See C3.)

## Implementation notes

### `src/lib/schemas.ts`

Implement exactly as written in **contracts.md C1**. Field names are camelCase. The `IsoDateSchema` is `YYYY-MM-DD`, not full ISO timestamps — bookings are full-day stays.

### `src/lib/schema.sql`

Tables use snake_case columns. The DB layer maps to camelCase on read. Schema:

```sql
CREATE TABLE IF NOT EXISTS owners (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pets (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  species TEXT NOT NULL CHECK (species IN ('dog', 'cat', 'other')),
  breed TEXT NOT NULL,
  notes TEXT,
  photo_url TEXT
);

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('kennel', 'suite', 'villa')),
  capacity INTEGER NOT NULL CHECK (capacity > 0)
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  pet_id TEXT NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('confirmed', 'checked_in', 'checked_out', 'cancelled')),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_bookings_room_dates ON bookings(room_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_bookings_pet ON bookings(pet_id);
CREATE INDEX IF NOT EXISTS idx_pets_owner ON pets(owner_id);
```

### `src/lib/db.ts`

```ts
import Database from "better-sqlite3";
import { mkdirSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { migrate } from "./migrate";

let _db: Database.Database | null = null;

function dbPath(): string {
  return process.env.PET_HOTEL_DB ?? "./data/pet-hotel.db";
}

export function getDb(): Database.Database {
  if (_db) return _db;
  const path = dbPath();
  const dir = dirname(path);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  _db = new Database(path);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  migrate(_db);
  return _db;
}

export function resetDb(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}
```

### `src/lib/migrate.ts`

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type Database from "better-sqlite3";

export function migrate(db: Database.Database): void {
  const sql = readFileSync(join(process.cwd(), "src/lib/schema.sql"), "utf8");
  db.exec(sql);
}
```

> Note: `process.cwd()` is fine here. The workshop app is only ever run from the project root via `pnpm dev` / `pnpm seed`.

### `src/lib/queries.ts`

Implement every function in C7. Each is a synchronous prepared statement. Map snake_case → camelCase. Key implementation details:

- `createBooking` / `createPet`: generate `id = crypto.randomUUID()`. Cast to `string`.
- `listBookings` filters: build SQL conditionally based on which filters are provided. `from` filters `check_out >= from`, `to` filters `check_in <= to`. Result is ordered by `check_in DESC`.
- All functions accept primitives only — no Date objects. Dates are strings throughout.
- Return `null` from `get*` when no row found; return `false` from `deleteBooking` when no row matched.
- Map every row through a small `rowToBooking` / `rowToPet` / `rowToOwner` / `rowToRoom` helper that translates columns. Validate the result with the Zod schema if you want belt-and-braces (recommended in dev only).

Example mapper sketch:

```ts
function rowToBooking(row: any): Booking {
  return BookingSchema.parse({
    id: row.id,
    petId: row.pet_id,
    roomId: row.room_id,
    checkIn: row.check_in,
    checkOut: row.check_out,
    status: row.status,
    notes: row.notes,
  });
}
```

## Reference template

The contracts file (C1, C2, C7) is the canonical reference for exported names and signatures. Match it verbatim — any deviation breaks P2.

## Acceptance criteria

- [x] `src/lib/schemas.ts` exports every symbol listed in C1 (`Owner`, `Pet`, `Room`, `Booking`, `Species`, `RoomTier`, `BookingStatus`, all schemas, plus `CreateBookingSchema`, `CreatePetSchema`, `UpdateBookingSchema`)
- [x] `src/lib/db.ts` exports `getDb` and `resetDb` matching C2
- [x] `src/lib/migrate.ts` exports `migrate` matching C2
- [x] `src/lib/schema.sql` defines `owners`, `pets`, `rooms`, `bookings` tables with the column types listed above
- [x] `src/lib/queries.ts` exports every function listed in C7
- [x] Running `rm -rf data && pnpm tsx -e "import('./src/lib/db.js').then(m => { m.getDb(); console.log('ok'); })"` (or equivalent) creates `data/pet-hotel.db` with empty tables, no errors
- [x] `pnpm typecheck` passes
- [ ] `pnpm lint` passes <!-- 2 pre-existing errors in carousel.tsx and use-mobile.ts (out of scope for W1.1; zero errors in any src/lib file) -->

## Out of scope

- Do **not** write seed data — that's W1.2
- Do **not** write API routes — that's P2
- Do **not** create `src/lib/api.ts` — that's P2 (the first agent to need it creates it)
- Do **not** implement double-booking detection in `queries.ts` — there must be no overlap-check helper anywhere yet
