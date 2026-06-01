# W7.2 — Invoice & payment query helpers

**Phase:** P7
**Depends on:** W7.1
**Parallel-safe within phase:** no (depends on W7.1; W7.3 depends on this)

## Goal

Add the server-side data-access layer for invoices and payments to `src/lib/queries.ts`, mirroring the existing booking/pet/owner row-mapper pattern. This item owns contract **C11**: list/get/create/update/delete for invoices, list/create for payments, with all enrichment (`totalCents`, `paidCents`, `balanceCents`, `derivedStatus`) computed here via the C10 utils. When done, both the P8 routes and the P9 server pages have a typed, transaction-safe API into the DB with no SQL leaking upward.

## Inputs to read before writing code

- `docs/redesign/contracts.md` (C9 types, C10 utils, C11 signatures + behavioral contract)
- `src/lib/queries.ts` (match the `rowToX` mapper style, the filter-building style in `listBookings`, and `crypto.randomUUID()` id generation)
- `src/lib/schemas.ts` (the W7.1 additions — import the invoice/payment schemas + types)
- `src/lib/money.ts`, `src/lib/invoice-status.ts` (the W7.1 utils this item calls)
- `src/lib/db.ts` (`getDb()`, `db.transaction(...)`)

## Files this item creates / edits

- `src/lib/queries.ts` (edit — append invoice/payment query helpers + row mappers)

## Implementation notes

- **Row mappers:** add `rowToInvoice`, `rowToLineItem`, `rowToPayment` that `Schema.parse({...})` mapping snake_case → camelCase (`booking_id → bookingId`, `unit_amount_cents → unitAmountCents`, `paid_date → paidDate`), exactly like the existing mappers. Keep the `// eslint-disable-next-line ... raw SQLite row` comment style.
- **Enrichment helper (private):** write one local `enrich(invoice, lineItems, payments, today)` that returns `InvoiceWithBalance`/`InvoiceDetail` fields using `invoiceTotalCents`, `paymentsTotalCents`, `balanceCents`, and `deriveInvoiceStatus`. Compute `today = format(new Date(), "yyyy-MM-dd")` once per call (import `format` from `date-fns`, already a dep).
- **`listInvoices(filters)`:** `SELECT * FROM invoices`, optionally `WHERE owner_id = ?` (the only SQL-level filter). For each invoice, load its line items and payments (a per-row query is fine at workshop scale), enrich, then — if `filters.status` is set — keep only rows whose **`derivedStatus`** matches (rule 18; the status filter is on the derived value, not the column). Order by `issued_date DESC NULLS LAST` then `id` (drafts with null issued_date sort last); SQLite sorts NULLs first, so `ORDER BY issued_date IS NULL, issued_date DESC` achieves "nulls last".
- **`getInvoice(id)`:** load the invoice, its line items, its payments; return enriched `InvoiceDetail` or `null`.
- **`createInvoice(input)`:** wrap in `db.transaction(() => { ... })`: insert the invoice row (generate id; `issued_date`/`due_date`/`notes` may be null), then insert each `lineItems[]` row with its own generated id and `invoice_id`. Return `getInvoice(newId)!`.
- **`updateInvoice(id, input)`:** read existing; if missing return `null`. Merge only the patchable fields (`status`, `issuedDate`, `dueDate`, `notes`) and `UPDATE` them — never `booking_id`/`owner_id`, never line items. Return `getInvoice(id)`.
- **`deleteInvoice(id)`:** `DELETE FROM invoices WHERE id = ?`; line items + payments cascade. Return `result.changes > 0`.
- **`listPayments(invoiceId)`:** `SELECT * FROM payments WHERE invoice_id = ? ORDER BY paid_date DESC`.
- **`createPayment(invoiceId, input)`:** if `getInvoice(invoiceId)` is null return `null` (route maps to 404); else insert payment row (generated id) and return the mapped `Payment`. Recording a payment does **not** mutate `invoices.status` — `derivedStatus` recomputes to `paid` automatically once the balance hits zero (rule 18).

## Acceptance criteria

- [ ] `src/lib/queries.ts` exports `listInvoices`, `getInvoice`, `createInvoice`, `updateInvoice`, `deleteInvoice`, `listPayments`, `createPayment` with the C11 signatures
- [ ] `createInvoice` inserts invoice + all line items inside one `db.transaction(...)` (verify: a line-item insert failure rolls back the invoice)
- [ ] `listInvoices({ status: "overdue" })` returns only invoices whose **derived** status is overdue (proves filtering is on `derivedStatus`, not the column)
- [ ] `createPayment` returns `null` for an unknown invoice id; a payment that zeroes the balance makes `getInvoice(...).derivedStatus === "paid"` without any status write
- [ ] enrichment fields (`totalCents`, `paidCents`, `balanceCents`, `derivedStatus`) are present and correct on every `InvoiceWithBalance`/`InvoiceDetail` returned
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes (W7.1 tests still green; no new tests required here unless you add query-level ones)

## Out of scope

- No route handlers — that is P8.
- No seed data — that is W7.3.
- No edits to existing booking/pet/owner/room query functions (rule 19).
- Do not add line-item editing to `updateInvoice` (line items are set at creation only; documented in C9).
- Do not write `paid`/`overdue` into the `status` column anywhere (rule 18).
