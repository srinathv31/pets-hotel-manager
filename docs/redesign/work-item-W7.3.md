# W7.3 — Extend the idempotent seed with invoices, line items, payments

**Phase:** P7
**Depends on:** W7.1, W7.2
**Parallel-safe within phase:** no (depends on the schema + queries above)

## Goal

Give the seeded demo database a realistic spread of invoices so every UI surface has something to show on first load: at least one invoice in each status (draft, sent, paid, overdue, void), with line items and — where appropriate — payments. The seed stays idempotent (`pnpm seed` produces identical state every run) and respects FK order. When done, `/invoices`, the dashboard card, and the detail page all render populated, varied data without anyone creating a record by hand.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rule 20 — idempotent, FK-ordered, extends-not-rewrites)
- `src/lib/seed.ts` (the wipe/reinsert transaction + insert prepares)
- `src/lib/seed-data.ts` (the pure data arrays + `isoDate(offset)` helper + existing `OWNERS`/`ROOMS`/`PETS`/`buildBookings()` ids to reference)
- `src/lib/queries.ts` (do not call queries from seed; insert with raw prepares like the existing seed does — but match the column lists)
- `src/lib/schemas.ts` (status/method enums so the seed data is valid)

## Files this item creates / edits

- `src/lib/seed-data.ts` (edit — add `INVOICES`, `INVOICE_LINE_ITEMS`, `PAYMENTS` arrays + a `buildInvoices()`-style builder for date-relative fields)
- `src/lib/seed.ts` (edit — add wipe + insert for the three new tables in correct FK order)

## Implementation notes

- **Data shape (seed-data.ts):** add three exported arrays of plain objects keyed by stable ids (`invoice-001`, `li-001`, `pay-001`, …). Reference existing booking ids and their owners (resolve owner via the existing pet → owner chain; pick bookings where it reads naturally — e.g. `checked_out` bookings for paid invoices). Dates that must stay relative to "today" go through `isoDate(offset)` inside a builder function (mirror `buildBookings()`), since top-level array literals are evaluated once.
- **Coverage (aim for ~8–10 invoices):**
  - **paid** — base `status: "sent"`, `issuedDate` past, `dueDate` past or near, line items summing to e.g. `$420.00`, with one or more payments summing to the full total → derives to `paid`.
  - **overdue** — base `"sent"`, `dueDate = isoDate(-5)` (past), payments `< total` (or none) → derives to `overdue`.
  - **sent (outstanding, not due)** — base `"sent"`, `dueDate = isoDate(10)` (future), no/partial payments → derives to `sent`.
  - **draft** — base `"draft"`, `issuedDate: null`, `dueDate: null`, line items present, no payments → derives to `draft`.
  - **void** — base `"void"`, any line items, no payments → derives to `void`.
  - At least one invoice with **2–3 line items** (nightly room charge + add-ons like grooming/daycare) so totals aren't trivial, and at least one with a **partial** payment so a non-zero balance shows.
- **Line items:** `quantity` and `unit_amount_cents` integers (rule 17). Example: `{ description: "Suite — nightly", quantity: 5, unitAmountCents: 6000 }` ($300.00), `{ description: "Grooming", quantity: 1, unitAmountCents: 4500 }`.
- **seed.ts wipe order:** inside the existing `db.transaction`, add deletes **before** `DELETE FROM bookings` in this order: `payments`, `invoice_line_items`, `invoices` (they FK onto bookings/owners, so they must go first). Then the existing deletes run.
- **seed.ts insert order:** after the existing bookings insert, add inserts in this order: `invoices`, `invoice_line_items`, `payments`. Use prepared statements with the exact snake_case column lists from C12.
- **Console summary:** extend the final `console.log` to include invoice/payment counts (optional but nice for the screen-share).
- **Idempotency:** because the seed wipes and reinserts fixed ids/data every run, repeated `pnpm seed` yields identical rows. Do not use random ids or `Date.now()` for stored values — only `isoDate(offset)` for the relative dates.

## Acceptance criteria

- [ ] `pnpm seed:reset && pnpm seed` exits 0 and prints a summary including invoice + payment counts
- [ ] Running `pnpm seed` twice in a row produces an identical DB (idempotent — same row count, same ids); no FK constraint errors
- [ ] The seeded set contains at least one invoice that **derives** to each of `draft`, `sent`, `paid`, `overdue`, `void` (verify via `GET /api/invoices` once P8 exists, or a quick `queries.listInvoices()` check)
- [ ] At least one invoice has multiple line items and at least one has a partial payment (non-zero balance)
- [ ] Every seeded `invoice.booking_id` / `invoice.owner_id` references an existing booking/owner; deleting a seeded invoice cascades its line items + payments
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes

## Out of scope

- Do not modify the existing `OWNERS`/`ROOMS`/`PETS` arrays or `buildBookings()` rows (rule 19) — only reference their ids.
- Do not change the bookings wipe/insert logic beyond adding the new deletes ahead of it.
- No UI, no routes, no query-function changes (those are W7.2 / P8).
- Do not seed `paid`/`overdue` into the stored `status` column — seed the base intent (`sent`/`draft`/`void`) and let derivation produce paid/overdue (rule 18).
