# W9.2 — `/invoices/[id]` detail: line items, payments, balance, Record-payment dialog

**Phase:** P9
**Depends on:** P8 complete (reads `getInvoice`; the dialog POSTs to `/api/invoices/[id]/payments`; renders `InvoiceStatusBadge`)
**Parallel-safe within phase:** yes (with W9.1, W9.3, W9.4 — disjoint files)

## Goal

Build the invoice detail surface: a server page showing the invoice header (owner, booking, dates, derived-status badge), a line-items table with the computed total, a payments list, and the running balance — plus a client "Record payment" dialog that posts a payment and refreshes. This is where staff watch an invoice move toward paid.

## Inputs to read before writing code

- `node_modules/next/dist/docs/` — server components, dynamic route segments, `await params`, `notFound()`
- `docs/redesign/contracts.md` (C9 `InvoiceDetail`, C10 `formatCents`, C11 `getInvoice`, C12 payments route, C13 badge)
- `src/app/bookings/[id]/page.tsx` (the canonical detail-page layout: two-column grid, summary `Card`, owner block — mirror it)
- `src/components/bookings/booking-form.tsx` + `new-booking-dialog.tsx` (the react-hook-form + Zod + Sonner + `router.refresh()` mutation pattern to mirror for the payment dialog)
- `src/lib/queries.ts` (`getInvoice`, `getOwner`, `getBooking`, `getPet`), `src/components/ui/dialog.tsx`, `src/components/ui/table.tsx`

## Files this item creates / edits

- `src/app/invoices/[id]/page.tsx` (create — server component; `notFound()` on missing id)
- `src/components/invoices/record-payment-dialog.tsx` (create — `"use client"`)
- `src/components/invoices/invoice-detail.tsx` (create — presentational: line-items table + payments list + totals; OPTIONAL, may inline into the page instead)

## Implementation notes

- **Server page:** `const { id } = await params; const invoice = getInvoice(id); if (!invoice) notFound();`. Resolve display context read-only: `getOwner(invoice.ownerId)`, `getBooking(invoice.bookingId)`, and the booking's pet for a friendly label. Layout mirrors the booking detail two-column grid.
- **Summary card:** owner name + contact, linked booking (e.g. "Booking — {pet.name}", link to `/bookings/[id]`), issued/due dates (`date-fns` `format`, "—" when null), and `<InvoiceStatusBadge status={invoice.derivedStatus} />` in the header.
- **Line items:** a `Table` of description / quantity / unit (`formatCents(unitAmountCents)`) / amount (`formatCents(quantity * unitAmountCents)`), with a total row `formatCents(invoice.totalCents)`.
- **Payments + balance:** a list of payments (method, `paidDate`, `formatCents(amountCents)`), a paid-to-date line (`formatCents(invoice.paidCents)`), and a prominent **Balance** = `formatCents(invoice.balanceCents)`. When balance ≤ 0, the derived badge already reads "Paid".
- **Record-payment dialog (`"use client"`):** a `Dialog` triggered by a "Record payment" `Button`. Inside, a `react-hook-form` + `zodResolver` form with fields: amount (dollars input → convert to integer cents on submit; validate positive), method (`Select`: Card / Cash / Transfer), paid date (`DatePicker` → `format(d, "yyyy-MM-dd")`, default today). On submit, `POST /api/invoices/${id}/payments` with `{ amountCents, method, paidDate }`. On `!res.ok` → `toast.error(err.error ?? "Could not record payment")`; on success → `toast.success("Payment recorded")`, close the dialog, and `startTransition(() => router.refresh())` so the server page re-reads the new balance. Mirror `booking-form.tsx` exactly for the transition/refresh/toast wiring.
- **Dollars → cents:** parse the dollar input to cents as an integer (e.g. `Math.round(parseFloat(value) * 100)`) at the form edge only; never store the float (rule 17). Guard NaN / non-positive in the Zod form schema.
- Disable the Record-payment trigger (or show a note) when `derivedStatus` is `void` — optional polish, not required.

## Acceptance criteria

- [ ] `/invoices/<id>` renders header (owner, linked booking, dates, derived badge), the line-items table with a correct `formatCents` total, the payments list, and the running balance; unknown id → `notFound()` (404 page)
- [ ] opening "Record payment", submitting a valid amount, posts to `/api/invoices/<id>/payments`, shows a success toast, closes the dialog, and the page reflects the new `paidCents`/`balanceCents` (and flips to "Paid" when balance hits 0) — verified at runtime (Playwright)
- [ ] an invalid amount (empty, 0, negative, non-numeric) is blocked by form validation and never posts; an API error surfaces via `toast.error`
- [ ] all money on the page is rendered through `formatCents` (no raw cents, no hand-rolled `$` strings)
- [ ] **liveness: every interactive control (the Record-payment dialog, its method `Select`, its date picker) opens and the route stays responsive; `pnpm liveness` exits 0**
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes

## Out of scope

- No invoice list/create/dashboard (W9.1 / W9.3 / W9.4).
- No line-item editing on this page (line items are fixed at creation per C9); no payment editing/deletion (record + view only).
- Do not edit the bookings detail page or any existing page; link to `/bookings/[id]` read-only (rule 19).
- Do not edit `src/components/ui/*` primitives (rule 6).
- Do not edit `scripts/liveness-gate.mjs` — W9.1 is its sole editor this phase (a second editor serializes the parallel phase). Prove responsiveness via a Playwright runtime check + a green `pnpm liveness`.
