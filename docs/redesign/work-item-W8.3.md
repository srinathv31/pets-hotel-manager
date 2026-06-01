# W8.3 — `GET | POST /api/invoices/[id]/payments`

**Phase:** P8
**Depends on:** W7.1, W7.2 (P7 complete)
**Parallel-safe within phase:** yes (with W8.1, W8.2, W8.4 — disjoint files)

## Goal

Build the payments subroute scoped under an invoice: list the payments recorded against an invoice, and record a new payment. This is the surface the Record-payment dialog posts to and the detail page reads. Producer of the payments half of contract **C12**.

## Inputs to read before writing code

- `node_modules/next/dist/docs/` — App Router nested dynamic route handlers in Next.js 16; `params` is a `Promise`
- `docs/redesign/contracts.md` (C3 envelope, C11 `listPayments`/`createPayment`, C12 routes)
- `src/lib/queries.ts` (`listPayments`, `createPayment` — note `createPayment` returns `null` for an unknown invoice), `src/lib/schemas.ts` (`CreatePaymentSchema`), `src/lib/api.ts`

## Files this item creates / edits

- `src/app/api/invoices/[id]/payments/route.ts` (create)

## Implementation notes

- **Signature:** `{ params }: { params: Promise<{ id: string }> }`; `const { id } = await params;` (the `[id]` here is the invoice id). Verify the nested-segment convention against the Next 16 docs.
- **GET:** to distinguish "invoice has no payments" (`[]`) from "invoice doesn't exist" (`404`), first check existence via `getInvoice(id)` (or rely on `listPayments` + a presence check). If the invoice is unknown → `jsonError("Invoice not found", 404)`; else `jsonOk(listPayments(id))` (`Payment[]`, possibly empty).
- **POST:** `CreatePaymentSchema.safeParse(body)` → `400` with flattened issues on failure. Call `createPayment(id, parsed.data)`; `null` → `jsonError("Invoice not found", 404)`; else `jsonOk(payment, 201)`. Recording a payment never writes `invoices.status` — the balance/`derivedStatus` recompute on the next read (rule 18).
- `amountCents` must be a positive integer (enforced by `CreatePaymentSchema` / the column CHECK); `method` is `card|cash|transfer`; `paidDate` is a required ISO date.
- try/catch → `500` envelope.

## Acceptance criteria

- [ ] `GET /api/invoices/<id>/payments` returns `200` `Payment[]` (empty array for an invoice with no payments) and `404` for an unknown invoice id
- [ ] `POST /api/invoices/<id>/payments` with a valid body returns `201` with the created `Payment`; a follow-up `GET /api/invoices/<id>` shows the payment reflected in `paidCents`/`balanceCents` and, if balance ≤ 0, `derivedStatus === "paid"`
- [ ] `POST` with `amountCents <= 0`, a bad `method`, or a malformed `paidDate` returns `400` with `details`; `POST` to an unknown invoice id returns `404`
- [ ] responses use the `{ error, details }` envelope on failure (C3)
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes

## Out of scope

- No invoice collection/item routes (W8.1/W8.2), no UI.
- Do not implement payment editing or deletion — record + list only.
- Do not mutate `invoices.status` when a payment is recorded (rule 18).
- Consume `queries.ts`/`schemas.ts`/`api.ts` only (rule 21).
