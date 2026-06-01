# W7.1 — Schema, Zod types, money + status utilities (with tests)

**Phase:** P7
**Depends on:** none
**Parallel-safe within phase:** no (W7.2 and W7.3 import what this item produces)

## Goal

Lay the typed foundation for the whole invoicing epic: the three new SQLite tables, the Zod schemas + inferred types, and the two pure helper modules every later item builds on. When this item is done, `pnpm typecheck` knows every invoice/payment/line-item shape, `pnpm test` proves the cents math and status derivation, and nothing downstream has to guess at a shape or a rounding rule. This item produces contracts **C9, C10**, and the schema half of **C12** — the rest of the epic is a consumer of this file set.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 17–21, the invoicing addendum)
- `docs/redesign/contracts.md` (C9, C10, C12 schema block — match the signatures verbatim)
- `src/lib/schema.sql` (append below the existing tables — do not edit existing ones)
- `src/lib/schemas.ts` (append below the existing exports; reuse the existing `IsoDateSchema`)
- `src/lib/db.ts` (confirm `foreign_keys = ON` — cascades depend on it)
- `node_modules/next/dist/docs/` is not needed here (no route/React code in this item)

## Files this item creates / edits

- `src/lib/schema.sql` (edit — append the 3 `CREATE TABLE` blocks + indexes from C12)
- `src/lib/schemas.ts` (edit — append the C9 schemas/types)
- `src/lib/money.ts` (create — C10 money helpers)
- `src/lib/money.test.ts` (create — cents math + formatting)
- `src/lib/invoice-status.ts` (create — C10 `deriveInvoiceStatus`)
- `src/lib/invoice-status.test.ts` (create — status derivation table)

## Implementation notes

- **schema.sql:** paste the three `CREATE TABLE IF NOT EXISTS` blocks and four indexes from C12 exactly, appended after the `bookings` indexes. `booking_id` and `owner_id` are FKs with `ON DELETE CASCADE`; line items and payments cascade off `invoices`. Money columns are `INTEGER` (rule 17). Leave a blank line between the existing schema and the appended section.
- **schemas.ts:** append the C9 block. `InvoiceSchema` reuses `IsoDateSchema` (already exported) for `issuedDate`/`dueDate` wrapped in `.nullable()`. `CreateInvoiceSchema` extends with `lineItems: z.array(CreateInvoiceLineItemSchema).min(1)`. `UpdateInvoiceSchema` omits `bookingId`/`ownerId` then `.partial()` (PATCH never re-parents an invoice or edits line items). The enriched `InvoiceWithBalance` / `InvoiceDetail` are **plain `type` aliases, not Zod schemas** — they are computed, never parsed from input.
- **money.ts:** pure integer arithmetic. `lineItemAmountCents` = `quantity * unitAmountCents`. `invoiceTotalCents` / `paymentsTotalCents` are reduces. `balanceCents(total, paid)` = `total - paid` (may be negative on overpayment — that's allowed; `deriveInvoiceStatus` treats `<= 0` as paid). `formatCents` renders cents → `"$1,234.56"` using `(cents / 100)` with `Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })`; negatives render `"-$5.00"`. No floats enter storage — formatting is the only place division happens.
- **invoice-status.ts:** implement `deriveInvoiceStatus` exactly in the order documented in C10 (void → draft → paid → overdue → sent). Guard `dueDate === null` before the `<` comparison so a draft/undated invoice never reports overdue. String compare on ISO dates (`"2026-05-30" < "2026-05-31"`) is correct — no `Date` parsing needed.
- **Theme/typing:** TypeScript strict, no `any`. Import `InvoiceStatus` from `@/lib/schemas` in `invoice-status.ts`.

## Reference template

`money.ts` formatting (match this rounding/format behavior):

```ts
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}
```

## Acceptance criteria

- [ ] `src/lib/schemas.ts` exports `InvoiceStatusSchema`, `PaymentMethodSchema`, `InvoiceSchema`, `InvoiceLineItemSchema`, `PaymentSchema`, `CreateInvoiceSchema`, `UpdateInvoiceSchema`, `CreatePaymentSchema`, `CreateInvoiceLineItemSchema`, and the types `Invoice`, `Payment`, `InvoiceLineItem`, `InvoiceWithBalance`, `InvoiceDetail` — shapes match C9 exactly
- [ ] `src/lib/schema.sql` contains `invoices`, `invoice_line_items`, `payments` tables with the C12 columns, CHECK constraints, and `ON DELETE CASCADE` FKs; the existing four tables are byte-for-byte unchanged
- [ ] `src/lib/money.ts` exports `lineItemAmountCents`, `invoiceTotalCents`, `paymentsTotalCents`, `balanceCents`, `formatCents`; `src/lib/invoice-status.ts` exports `deriveInvoiceStatus` (signature matches C10)
- [ ] `money.test.ts` covers: empty line items → 0, multi-item total, `formatCents(123456) === "$1,234.56"`, negative formatting, overpayment → negative balance
- [ ] `invoice-status.test.ts` covers all five branches incl. `void`/`draft` short-circuit, `dueDate === null` never overdue, `dueDate < today` unpaid → overdue, `balance <= 0` → paid
- [ ] `pnpm seed:reset && pnpm seed` runs without a schema error (tables create cleanly) — note: seed _data_ arrives in W7.3; this only proves the DDL is valid
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes (the two new test files included)

## Out of scope

- No `queries.ts` changes — that is W7.2.
- No seed data — that is W7.3.
- Do **not** add `paid`/`overdue` to any create/patch _input_ path; they are derived only (rule 18). The column CHECK still lists all five.
- Do **not** modify the `bookings`/`pets`/`owners`/`rooms` tables or the `// TODO: validate room availability` anchor (rule 19).
- No React, no routes, no `formatCents` callers yet.
