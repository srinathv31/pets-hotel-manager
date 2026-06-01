# W8.1 — `GET | POST /api/invoices`

**Phase:** P8
**Depends on:** W7.1, W7.2 (P7 complete)
**Parallel-safe within phase:** yes (with W8.2, W8.3, W8.4 — disjoint files, no cross-imports)

## Goal

Build the invoices collection route: list invoices with optional `status` and `owner` filters, and create an invoice (with its line items) from a Zod-validated body. This is the read surface the `/invoices` list and the dashboard card consume, and the write surface the new-invoice form posts to. Producer of the collection half of contract **C12**.

## Inputs to read before writing code

- `node_modules/next/dist/docs/` — App Router route handlers in Next.js 16 (read before writing; this is not the Next.js in your training data)
- `docs/redesign/contracts.md` (C3 envelope, C11 queries, C12 routes)
- `src/app/api/bookings/route.ts` (the canonical GET-list-with-query + POST pattern to mirror: `safeParse`, `z.flattenError`, `jsonOk`/`jsonError`, try/catch → 500)
- `src/lib/queries.ts` (`listInvoices`, `createInvoice`), `src/lib/schemas.ts` (`CreateInvoiceSchema`, `InvoiceStatusSchema`), `src/lib/api.ts` (`jsonOk`, `jsonError`)

## Files this item creates / edits

- `src/app/api/invoices/route.ts` (create)

## Implementation notes

- **GET:** parse `request.nextUrl.searchParams` with a local `InvoicesQuerySchema = z.object({ status: InvoiceStatusSchema.optional(), owner: z.string().optional() })`. Map `owner` → `ownerId` when calling `listInvoices({ status, ownerId })`. Invalid params → `jsonError("Invalid query parameters", 400, z.flattenError(...))`. Success → `jsonOk(invoices)` (array of `InvoiceWithBalance`).
- **POST:** `await request.json().catch(() => null)`, `CreateInvoiceSchema.safeParse(body)`. On failure → `jsonError("Invalid invoice payload", 400, z.flattenError(...))`. On success → `jsonOk(createInvoice(parsed.data), 201)` (returns `InvoiceDetail`).
- Wrap each handler in try/catch; log and return `jsonError("Internal server error", 500)` on unexpected errors — exactly like the bookings route.
- This route does **not** compute balances itself — `listInvoices`/`createInvoice` already return enriched shapes.
- **Coordination:** `src/lib/api.ts` already exists (from the original build) — import it; do not recreate it.

## Acceptance criteria

- [ ] `GET /api/invoices` returns `200` with a JSON array; `?status=overdue` and `?owner=<id>` each narrow the result; an invalid `status` returns `400` with `{ error, details }`
- [ ] `POST /api/invoices` with a valid `CreateInvoiceSchema` body (incl. ≥1 line item) returns `201` with the created `InvoiceDetail` (line items present, balance computed)
- [ ] `POST` with a missing/empty `lineItems` or bad money value returns `400` with flattened Zod issues in `details`
- [ ] every response is the `{ error, details }` envelope on failure and the bare entity/array on success (C3)
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes

## Out of scope

- No `[id]` route (W8.2), no payments route (W8.3), no UI.
- Do not implement line-item editing or status auto-transitions here.
- Do not touch `src/lib/api.ts`, `queries.ts`, or `schemas.ts` (consume only) — those are P7-owned.
- Do not touch the bookings route or its `// TODO: validate room availability` anchor (rule 19).
