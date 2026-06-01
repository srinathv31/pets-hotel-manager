# W8.2 — `GET | PATCH | DELETE /api/invoices/[id]`

**Phase:** P8
**Depends on:** W7.1, W7.2 (P7 complete)
**Parallel-safe within phase:** yes (with W8.1, W8.3, W8.4 — disjoint files)

## Goal

Build the single-invoice route: fetch one enriched invoice, patch its editable fields (status / dates / notes), and delete it (cascading line items + payments). This is the surface the detail page reads and the status-change / void actions write. Producer of the item half of contract **C12**.

## Inputs to read before writing code

- `node_modules/next/dist/docs/` — App Router **dynamic** route handlers in Next.js 16; `params` is a `Promise` and must be `await`ed
- `docs/redesign/contracts.md` (C3 envelope + status codes, C11 queries, C12 routes)
- `src/app/api/bookings/route.ts` (mirror its validation/try-catch shape; note there is no existing `[id]` route to copy, so follow the Next 16 docs for the dynamic-segment signature)
- `src/lib/queries.ts` (`getInvoice`, `updateInvoice`, `deleteInvoice`), `src/lib/schemas.ts` (`UpdateInvoiceSchema`), `src/lib/api.ts`

## Files this item creates / edits

- `src/app/api/invoices/[id]/route.ts` (create)

## Implementation notes

- **Signature:** `export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> })` — `const { id } = await params;`. Same async-params shape for PATCH and DELETE. Confirm the exact convention against `node_modules/next/dist/docs/` before writing.
- **GET:** `getInvoice(id)`; `null` → `jsonError("Invoice not found", 404)`; else `jsonOk(detail)` (`InvoiceDetail`).
- **PATCH:** parse body with `UpdateInvoiceSchema.safeParse`; `400` on failure with flattened issues. Call `updateInvoice(id, parsed.data)`; `null` → `404`; else `jsonOk(updated)`. `UpdateInvoiceSchema` only allows `status`/`issuedDate`/`dueDate`/`notes` — it cannot re-parent the invoice or edit line items (enforced by the schema from C9).
- **DELETE:** `deleteInvoice(id)`; `false` → `jsonError("Invoice not found", 404)`; `true` → `jsonOk({ ok: true })` (200). Cascade removes line items + payments (FK from C12).
- try/catch → `jsonError("Internal server error", 500)` on each handler.

## Acceptance criteria

- [ ] `GET /api/invoices/<id>` returns `200` `InvoiceDetail` for a seeded id and `404` `{ error }` for an unknown id
- [ ] `PATCH /api/invoices/<id>` with `{ status: "void" }` returns `200` and the updated invoice; an invalid body returns `400` with `details`; an unknown id returns `404`
- [ ] a `PATCH` body attempting to change `bookingId`/`ownerId` or pass `lineItems` is silently ignored (schema strips them) or rejected — never re-parents the invoice
- [ ] `DELETE /api/invoices/<id>` returns `200 { ok: true }`, removes the invoice, and cascades its line items + payments (a follow-up `GET` is `404`); unknown id → `404`
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes

## Out of scope

- No collection route (W8.1), no payments route (W8.3), no UI.
- Do not add line-item mutation to PATCH.
- Do not write `paid`/`overdue` to the status column via PATCH (rule 18) — only `draft`/`sent`/`void` are valid base-intent writes; derivation handles the rest.
- Consume `queries.ts`/`schemas.ts`/`api.ts` only — do not edit them (rule 21).
