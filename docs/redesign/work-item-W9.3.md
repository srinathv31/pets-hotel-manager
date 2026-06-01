# W9.3 — `/invoices/new` create form: pick booking → prefill owner, add line items

**Phase:** P9
**Depends on:** P8 complete (POSTs to `/api/invoices`)
**Parallel-safe within phase:** yes (with W9.1, W9.2, W9.4 — disjoint files)

## Goal

Build the create-invoice surface: a server page that loads bookings (+ pets + owners for labels) and a client form where staff pick a booking, see the owner auto-prefill, add one or more line items, set issue/due dates and notes, and submit. On success it posts to `/api/invoices` and routes to the new invoice's detail page. This is the only write-creation entry for the epic.

## Inputs to read before writing code

- `node_modules/next/dist/docs/` — server components, client `"use client"` boundary, `useRouter().push`
- `docs/redesign/contracts.md` (C9 `CreateInvoiceSchema` + line-item shape, C11 `createInvoice` response, C12 POST route)
- `src/components/bookings/booking-form.tsx` (the canonical react-hook-form + `zodResolver` + `Select` + `DatePicker` + Sonner + submit pattern to mirror)
- `src/lib/queries.ts` (`listBookings`, `listPets`, `listOwners`), `src/components/ui/form.tsx`, `select.tsx`, `date-picker.tsx`, `input.tsx`, `button.tsx`

## Files this item creates / edits

- `src/app/invoices/new/page.tsx` (create — server component)
- `src/components/invoices/invoice-form.tsx` (create — `"use client"`)

## Implementation notes

- **Server page:** `dynamic = "force-dynamic"`, `metadata.title = "New invoice"`. Load `listBookings()`, `listPets()`, `listOwners()` (all read-only existing queries) and pass to the form. Wrap in `PageContainer` (title "New invoice"). The form needs enough to label each booking (e.g. "{pet.name} · {checkIn}→{checkOut}") and to resolve its owner.
- **Owner prefill (read-only chain):** booking → pet (`booking.petId`) → owner (`pet.ownerId`). When a booking is selected, derive and display the owner name; submit `ownerId` resolved from the chosen booking. No fetch — the data is already on the client from the server page. If a booking's pet/owner can't be resolved, show a disabled/empty owner state (defensive, but seed data always resolves).
- **Form (mirror `booking-form.tsx`):** `useForm` + `zodResolver`. Fields:
  - **Booking** (`Select`, required) → on change, set a derived `ownerId` + show the owner name (read-only display, not an editable field).
  - **Status** (`Select`): `Draft` / `Sent` only (base intent; default `Draft`). Do **not** offer `Paid`/`Overdue`/`Void` here — those are derived or set later via PATCH (rule 18).
  - **Issued date** / **Due date** (`DatePicker`, optional → `format(d, "yyyy-MM-dd")` or `null`).
  - **Line items** (dynamic list via react-hook-form `useFieldArray`): each row = description (`Input`, required), quantity (`Input type=number`, int ≥ 1), unit amount in **dollars** (`Input`, converted to integer cents on submit). "Add line item" / "Remove" buttons. Require at least one line item (matches `CreateInvoiceSchema.lineItems.min(1)`).
  - **Notes** (`Textarea`, optional).
  - A live **total** preview using `formatCents(invoiceTotalCents(...))` as rows change (nice polish; recompute from the watched field array).
- **Submit:** build the `CreateInvoiceSchema` body — `{ bookingId, ownerId, status, issuedDate, dueDate, notes, lineItems: [{ description, quantity, unitAmountCents }] }` (dollars→cents via `Math.round(dollars * 100)`; never store the float, rule 17). `POST /api/invoices`. On `!res.ok` → `toast.error(err.error ?? "Could not create invoice")`. On success → read the returned `InvoiceDetail`, `toast.success("Invoice created")`, and `router.push(\`/invoices/${created.id}\`)`.
- **Edge cases to handle:** empty line items (blocked by validation), quantity 0/negative (blocked), unit amount non-numeric/negative (blocked), due date before issued date (optional soft-validate with a `refine`, mirroring booking-form's checkOut≥checkIn refine).

## Acceptance criteria

- [ ] `/invoices/new` renders the form; selecting a booking displays the correctly resolved owner (booking → pet → owner) without a network call
- [ ] the line-items field array supports add/remove, requires ≥1 row, and a live total preview updates via `formatCents` as rows change
- [ ] submitting a valid invoice posts `CreateInvoiceSchema`-shaped JSON to `/api/invoices`, shows a success toast, and navigates to `/invoices/<newId>` — verified at runtime (Playwright)
- [ ] invalid input (no line items, quantity ≤ 0, non-numeric/negative amount) is blocked by validation and never posts; an API error surfaces via `toast.error`
- [ ] the status `Select` offers only `Draft`/`Sent` (no `Paid`/`Overdue`/`Void`)
- [ ] **liveness: every interactive control (booking `Select`, status `Select`, date pickers, add/remove line-item buttons) opens/operates and the route stays responsive; `pnpm liveness` exits 0**
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes

## Out of scope

- No list/detail/dashboard (W9.1 / W9.2 / W9.4).
- Do not create/modify bookings, pets, or owners from this form — booking/owner are read-only inputs (rule 19).
- Do not offer derived statuses on create (rule 18).
- Do not edit `src/components/ui/*` primitives (rule 6).
- Do not edit `scripts/liveness-gate.mjs` — W9.1 is its sole editor this phase (a second editor serializes the parallel phase). Prove responsiveness via a Playwright runtime check + a green `pnpm liveness`.
