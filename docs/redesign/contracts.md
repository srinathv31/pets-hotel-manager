# Pet Hotel Workshop — Contracts

Typed surfaces shared across work-items. Each contract has exactly one **producer** and one or more **consumers**. If you're a consumer, your code must match these shapes exactly. If you're a producer, deviating from this file breaks downstream items.

Every signature here is canonical. `[[work-item-W1.1]]` and similar links point to the items that own each surface.

---

## C1 — Domain types and Zod schemas

**Producer:** [[work-item-W1.1]]
**Consumers:** all P2 API items, [[work-item-W1.2]] seed, all P4 UI items

Exports from `src/lib/schemas.ts`:

```ts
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
  email: z.string().email(),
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
  photoUrl: z.string().url().nullable(),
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
```

**Field name conventions:**

- Camel-case TS field names (`checkIn`, `ownerId`, `photoUrl`).
- The SQLite column names are snake_case (`check_in`, `owner_id`, `photo_url`). The DB layer in `src/lib/db.ts` is responsible for mapping. API responses and request bodies use camelCase.
- IDs are string nanoid-style (use `crypto.randomUUID()` — no extra dep needed). The DB layer generates IDs on insert.

---

## C2 — Database client

**Producer:** [[work-item-W1.1]]
**Consumers:** all P2 API items, [[work-item-W1.2]] seed

Exports from `src/lib/db.ts`:

```ts
import Database from "better-sqlite3";

// Singleton connection, lazily initialized. Calls migrate() on first access.
export function getDb(): Database.Database;

// Forces re-initialization. Used by seed:reset.
export function resetDb(): void;
```

Exports from `src/lib/migrate.ts`:

```ts
// Reads src/lib/schema.sql and applies it. Idempotent — uses CREATE TABLE IF NOT EXISTS.
export function migrate(db: Database.Database): void;
```

**Schema location:** `src/lib/schema.sql` (raw SQL, single file for the workshop — no migration history).

**DB file location:** `process.env.PET_HOTEL_DB ?? "./data/pet-hotel.db"`. The `./data/` directory must be `.gitignore`d. On first access, `getDb()` ensures the directory exists.

---

## C3 — API error envelope and status codes

**Producer:** all P2 API items (shared shape)
**Consumers:** all P4 UI items

Every API route returns JSON. Success returns the entity or list directly. Errors return:

```ts
type ApiError = {
  error: string; // human-readable message
  details?: unknown; // optional structured detail (typically Zod issues)
};
```

Status codes:

| Code | When                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------- |
| 200  | Successful GET / PATCH / DELETE                                                                         |
| 201  | Successful POST creating a resource                                                                     |
| 400  | Zod validation failure (`details` is the flattened Zod issues array)                                    |
| 404  | Resource not found by id                                                                                |
| 409  | Reserved for double-booking conflict response — **W2.1 leaves a TODO comment here, does not implement** |
| 500  | Unexpected server error (DB failure, etc.)                                                              |

UI components must handle 4xx/5xx by surfacing the `error` string in a Sonner `toast.error(...)`.

Helper utility expected at `src/lib/api.ts`:

```ts
export function jsonOk<T>(data: T, status?: number): Response;
export function jsonError(
  error: string,
  status: number,
  details?: unknown,
): Response;
```

This util is produced by [[work-item-W2.1]] (first P2 item to need it) and consumed by W2.2, W2.3, W2.4. To avoid producer ambiguity, W2.1 must land `src/lib/api.ts` even if the other P2 items run in parallel. Within the harness, the other P2 items must read this file before starting their route handlers; if the file does not exist yet, they create it instead of W2.1. Coordination rule: **whichever P2 agent starts first creates `src/lib/api.ts`; the others import from it.** See the corresponding note in each P2 brief.

---

## C4 — API route surfaces

**Producer:** P2 items
**Consumers:** P4 items

### Bookings — [[work-item-W2.1]]

```
GET    /api/bookings          -> Booking[]
  ?status=confirmed|checked_in|checked_out|cancelled
  ?roomId=<id>
  ?from=YYYY-MM-DD   (bookings whose checkOut >= from)
  ?to=YYYY-MM-DD     (bookings whose checkIn  <= to)

GET    /api/bookings/[id]     -> Booking | 404

POST   /api/bookings          body: CreateBookingSchema -> Booking (201)
  // TODO: validate room availability   ← exact text required

PATCH  /api/bookings/[id]     body: UpdateBookingSchema -> Booking
  // TODO: validate room availability   ← exact text required

DELETE /api/bookings/[id]     -> 204
```

### Pets — [[work-item-W2.2]]

```
GET    /api/pets              -> Pet[]         (triggers lazy photo fetch for any pet with photoUrl=null)
GET    /api/pets/[id]         -> Pet | 404     (triggers lazy photo fetch)
POST   /api/pets              body: CreatePetSchema -> Pet (201)
```

### Owners — [[work-item-W2.3]]

```
GET    /api/owners            -> Owner[]
GET    /api/owners/[id]       -> Owner | 404
```

### Rooms — [[work-item-W2.4]]

```
GET    /api/rooms             -> Room[]
```

---

## C5 — Pet photo fetch utility

**Producer:** [[work-item-W2.2]]
**Consumers:** [[work-item-W2.2]] internally; no other items call this directly

Exports from `src/lib/pet-photo.ts`:

```ts
// Resolves a photo URL for the species. Network call. Returns null on failure.
//   dog   -> https://dog.ceo/api/breeds/image/random        (message field)
//   cat   -> https://api.thecatapi.com/v1/images/search     (first item .url)
//   other -> https://api.thecatapi.com/v1/images/search     (fallback)
export async function fetchPetPhoto(species: Species): Promise<string | null>;

// Resolves a pet's photo, persisting it to pets.photo_url on first success.
// Safe to call on every read; no-op if pet already has a photoUrl.
export async function ensurePetPhoto(pet: Pet): Promise<Pet>;
```

External APIs are unauthenticated and have generous rate limits. Wrap the fetch in a 3s timeout; on timeout/error return null and leave the pet's `photo_url` unchanged. UI shows a placeholder when null.

---

## C6 — App shell components

**Producer:** [[work-item-W3.1]]
**Consumers:** all P4 items

Exports from `src/components/app-header.tsx`:

```ts
export function AppHeader(): JSX.Element;
```

Renders the top nav with brand mark + four links — Dashboard, Bookings, Pets, Rooms — plus a theme toggle button. Active link is highlighted via `aria-current="page"` and a subtle background. Uses `usePathname()` from `next/navigation`.

Exports from `src/components/page-container.tsx`:

```ts
export function PageContainer(props: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}): JSX.Element;
```

Standard page wrapper: max-width container, page title + description, optional right-aligned action slot, content area.

The root `src/app/layout.tsx` (already exists) is edited by W3.1 to render `<AppHeader />` above `{children}` and wrap `{children}` in a `<main>` element. Sonner `<Toaster />` is also mounted in the root layout.

---

## C7 — Server data-access helpers (optional but encouraged)

**Producer:** [[work-item-W1.1]]
**Consumers:** P2 API items; also P4 server components are allowed to import these directly instead of `fetch`-ing `/api/...` from a server component

Optional thin query helpers at `src/lib/queries.ts`:

```ts
export function listBookings(filters?: {
  status?: BookingStatus;
  roomId?: string;
  from?: string;
  to?: string;
}): Booking[];
export function getBooking(id: string): Booking | null;
export function createBooking(
  input: z.infer<typeof CreateBookingSchema>,
): Booking;
export function updateBooking(
  id: string,
  input: z.infer<typeof UpdateBookingSchema>,
): Booking | null;
export function deleteBooking(id: string): boolean;

export function listPets(): Pet[];
export function getPet(id: string): Pet | null;
export function createPet(input: z.infer<typeof CreatePetSchema>): Pet;

export function listOwners(): Owner[];
export function getOwner(id: string): Owner | null;

export function listRooms(): Room[];
```

Server components in P4 may import `listBookings` etc. directly instead of `fetch("/api/bookings")`. This is preferred for initial render (no extra round trip). Client-side mutations (form submit) still POST to `/api/...`.

This module is produced by W1.1 alongside the schema/db so it's ready when P2 starts.

---

## C8 — Workshop anchor: the missing overlap check

**Producer:** [[work-item-W2.1]]
**Consumer:** the live session itself (not a code consumer)

This is not a typed surface — it's a comment placement contract. The literal string

```
// TODO: validate room availability
```

must appear in `src/app/api/bookings/route.ts` (the POST handler) and `src/app/api/bookings/[id]/route.ts` (the PATCH handler), placed where the conflict check would naturally go (after Zod parse, before the insert/update). Workshop docs in W5.3 reference this comment by exact string.

---

# Invoicing & Payments contracts (C9–C13)

> Typed surfaces for the P7–P9 invoicing epic. Same rule as above: each contract has exactly one **producer** and one or more **consumers**; consumers must match these shapes exactly. All money is integer **cents**. Camel-case TS fields map to snake_case DB columns via the `queries.ts` row-mappers (rule 19 from `work-phases.md`).

## C9 — Invoicing domain types and Zod schemas

**Producer:** [[work-item-W7.1]]
**Consumers:** [[work-item-W7.2]] queries, [[work-item-W7.3]] seed, all P8 API items, [[work-item-W8.4]] badge, all P9 UI items

Appended to `src/lib/schemas.ts` (reuses the existing `IsoDateSchema`):

```ts
export const InvoiceStatusSchema = z.enum([
  "draft",
  "sent",
  "paid",
  "overdue",
  "void",
]);
export type InvoiceStatus = z.infer<typeof InvoiceStatusSchema>;

export const PaymentMethodSchema = z.enum(["card", "cash", "transfer"]);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const InvoiceSchema = z.object({
  id: z.string(),
  bookingId: z.string(),
  ownerId: z.string(),
  status: InvoiceStatusSchema,
  issuedDate: IsoDateSchema.nullable(), // null while draft
  dueDate: IsoDateSchema.nullable(),
  notes: z.string().nullable(),
});
export type Invoice = z.infer<typeof InvoiceSchema>;

export const InvoiceLineItemSchema = z.object({
  id: z.string(),
  invoiceId: z.string(),
  description: z.string().min(1),
  quantity: z.number().int().positive(),
  unitAmountCents: z.number().int().nonnegative(),
});
export type InvoiceLineItem = z.infer<typeof InvoiceLineItemSchema>;

export const PaymentSchema = z.object({
  id: z.string(),
  invoiceId: z.string(),
  amountCents: z.number().int().positive(),
  method: PaymentMethodSchema,
  paidDate: IsoDateSchema,
});
export type Payment = z.infer<typeof PaymentSchema>;

// ── Input schemas (no id; for POST/PATCH) ──
export const CreateInvoiceLineItemSchema = InvoiceLineItemSchema.omit({
  id: true,
  invoiceId: true,
});
export const CreateInvoiceSchema = InvoiceSchema.omit({ id: true }).extend({
  lineItems: z.array(CreateInvoiceLineItemSchema).min(1),
});
// PATCH edits invoice fields only — NOT bookingId/ownerId, NOT line items.
export const UpdateInvoiceSchema = InvoiceSchema.omit({
  id: true,
  bookingId: true,
  ownerId: true,
}).partial();
export const CreatePaymentSchema = PaymentSchema.omit({
  id: true,
  invoiceId: true,
});

// ── Enriched read shapes (COMPUTED at read time — never stored, never in a Zod schema) ──
export type InvoiceWithBalance = Invoice & {
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  derivedStatus: InvoiceStatus; // effective status for display (adds paid/overdue)
};
export type InvoiceDetail = InvoiceWithBalance & {
  lineItems: InvoiceLineItem[];
  payments: Payment[];
};
```

**Conventions:** camelCase TS ↔ snake_case columns (`bookingId`↔`booking_id`, `unitAmountCents`↔`unit_amount_cents`, `paidDate`↔`paid_date`). IDs are `crypto.randomUUID()` generated in the query layer on insert. `issuedDate`/`dueDate` are nullable ISO dates; `paidDate` is required.

---

## C10 — Money and invoice-status utilities

**Producer:** [[work-item-W7.1]]
**Consumers:** [[work-item-W7.2]] queries (the only caller of `deriveInvoiceStatus`); all P9 UI items + [[work-item-W8.4]] badge use `formatCents` / the `InvoiceStatus` labels

Exports from `src/lib/money.ts` (pure, no DB, no React — fully unit-testable):

```ts
export function lineItemAmountCents(item: {
  quantity: number;
  unitAmountCents: number;
}): number; // quantity * unitAmountCents
export function invoiceTotalCents(
  lineItems: Array<{ quantity: number; unitAmountCents: number }>,
): number; // Σ lineItemAmountCents
export function paymentsTotalCents(
  payments: Array<{ amountCents: number }>,
): number; // Σ amountCents
export function balanceCents(totalCents: number, paidCents: number): number; // total - paid
export function formatCents(cents: number): string; // 123456 -> "$1,234.56"; -500 -> "-$5.00"
```

Exports from `src/lib/invoice-status.ts` (pure):

```ts
import type { InvoiceStatus } from "@/lib/schemas";

// Effective display status. `today` and `dueDate` are YYYY-MM-DD. Order matters:
//   base === "void"                         -> "void"
//   base === "draft"                        -> "draft"
//   balanceCents <= 0                       -> "paid"
//   dueDate !== null && dueDate < today     -> "overdue"
//   otherwise                               -> "sent"
export function deriveInvoiceStatus(
  base: InvoiceStatus,
  balanceCents: number,
  dueDate: string | null,
  today: string,
): InvoiceStatus;
```

Colocated tests `money.test.ts` and `invoice-status.test.ts` are part of W7.1 (these are the epic's business-logic units — cents math + status derivation, the analogue of the booking overlap helper). Do **not** confuse these with the workshop's deliberately-missing room-availability tests (rule 10) — those remain unwritten.

---

## C11 — Invoicing query helpers

**Producer:** [[work-item-W7.2]]
**Consumers:** all P8 API items; P9 server components (list/detail/new/dashboard pages may call these directly instead of `fetch`-ing, mirroring the bookings pages)

Appended to `src/lib/queries.ts`:

```ts
export function listInvoices(filters?: {
  status?: InvoiceStatus;
  ownerId?: string;
}): InvoiceWithBalance[];
export function getInvoice(id: string): InvoiceDetail | null;
export function createInvoice(
  input: z.infer<typeof CreateInvoiceSchema>,
): InvoiceDetail;
export function updateInvoice(
  id: string,
  input: z.infer<typeof UpdateInvoiceSchema>,
): InvoiceDetail | null;
export function deleteInvoice(id: string): boolean;
export function listPayments(invoiceId: string): Payment[];
export function createPayment(
  invoiceId: string,
  input: z.infer<typeof CreatePaymentSchema>,
): Payment | null; // null if the invoice does not exist
```

**Behavioral contract (load-bearing):**

- `createInvoice` inserts the invoice **and** its line items in a single `db.transaction(...)`, then returns the enriched `InvoiceDetail`.
- Enrichment (`totalCents`, `paidCents`, `balanceCents`, `derivedStatus`) is computed via C10. `derivedStatus` uses `today = format(new Date(), "yyyy-MM-dd")` computed inside the query.
- The **`status` filter applies to `derivedStatus`** (so filtering `overdue`/`paid` works even though those are never stored). Filter `ownerId` in SQL; apply the `status` filter in JS after enrichment.
- `createPayment` returns `null` when the invoice id is unknown so the route can map it to a 404.
- `deleteInvoice` relies on `ON DELETE CASCADE` (C12 schema) to remove line items and payments.

---

## C12 — Invoicing REST API surfaces and schema

**Producer:** P8 items (routes); the 3 tables are added to `src/lib/schema.sql` by [[work-item-W7.1]]
**Consumers:** P9 UI items

Routes (all Zod-validated; errors use the existing `{ error, details }` envelope and `src/lib/api.ts` helpers — C3):

```
GET    /api/invoices                  -> InvoiceWithBalance[]
  ?status=draft|sent|paid|overdue|void   (filters on DERIVED status)
  ?owner=<ownerId>
POST   /api/invoices    body: CreateInvoiceSchema -> InvoiceDetail (201)

GET    /api/invoices/[id]             -> InvoiceDetail | 404
PATCH  /api/invoices/[id]  body: UpdateInvoiceSchema -> InvoiceDetail | 404
DELETE /api/invoices/[id]            -> 200 { ok: true } | 404   (cascades line items + payments)

GET    /api/invoices/[id]/payments            -> Payment[] | 404
POST   /api/invoices/[id]/payments  body: CreatePaymentSchema -> Payment (201) | 404
```

Status codes follow C3 (200/201/400/404/500). **Query param names are exactly `status` and `owner`.** Route handler params are async in Next.js 16 — the second arg is `{ params }: { params: Promise<{ id: string }> }` and must be `await`ed (see `node_modules/next/dist/docs/`).

Tables added to `src/lib/schema.sql` (idempotent `CREATE TABLE IF NOT EXISTS`; `foreign_keys = ON` is already set in `db.ts`, so cascades fire):

```sql
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('draft','sent','paid','overdue','void')),
  issued_date TEXT,
  due_date TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS invoice_line_items (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_amount_cents INTEGER NOT NULL CHECK (unit_amount_cents >= 0)
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  method TEXT NOT NULL CHECK (method IN ('card','cash','transfer')),
  paid_date TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invoices_owner ON invoices(owner_id);
CREATE INDEX IF NOT EXISTS idx_invoices_booking ON invoices(booking_id);
CREATE INDEX IF NOT EXISTS idx_line_items_invoice ON invoice_line_items(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);
```

These three `CREATE TABLE` blocks are **appended** below the existing tables in `schema.sql` — the bookings/pets/owners/rooms definitions are not touched (rule 19).

---

## C13 — Invoice status badge component

**Producer:** [[work-item-W8.4]]
**Consumers:** [[work-item-W9.1]] list, [[work-item-W9.2]] detail, [[work-item-W9.4]] dashboard card

Exports from `src/components/invoices/invoice-status-badge.tsx`:

```ts
export function InvoiceStatusBadge(props: {
  status: InvoiceStatus;
}): JSX.Element;
```

Mirrors `booking-status-badge.tsx`: a `Record<InvoiceStatus, { label, variant }>` config rendered through the shadcn `Badge`. Theme tokens / `Badge` variants only — no hex. Suggested mapping (tune to the warm theme): `draft → outline`, `sent → default`, `paid → secondary`, `overdue → destructive`, `void → outline` (muted). The component receives an already-**derived** status; it never computes one.
