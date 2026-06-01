# W9.1 — `/invoices` list: status filter + react-table, balance + badge per row

**Phase:** P9
**Depends on:** P8 complete (renders `InvoiceStatusBadge`; client filtering consumes `InvoiceWithBalance`)
**Parallel-safe within phase:** yes (with W9.2, W9.3, W9.4 — disjoint files; only this item edits `app-header.tsx`)

## Goal

Build the invoices index: a server page that loads enriched invoices and an owner lookup, rendering a `@tanstack/react-table` with a **status filter**, plus owner / total / balance / status-badge per row, a row count, an empty state, and a row action to open the detail page. Add the `/invoices` nav link. This is the primary entry point for the epic.

## Inputs to read before writing code

- `node_modules/next/dist/docs/` — server components, `Metadata`, `dynamic = "force-dynamic"` in Next.js 16
- `docs/redesign/contracts.md` (C9 `InvoiceWithBalance`, C10 `formatCents`, C11 `listInvoices`, C13 badge)
- `src/app/bookings/page.tsx` + `src/components/bookings/bookings-data-table.tsx` (the canonical server-page + react-table pattern to mirror — **including the memoization discipline**)
- `src/components/bookings/filter-bookings.ts` (+ `.test.ts`) — the pure in-memory filter helper pattern to mirror
- `src/components/app-header.tsx` (`NAV` array — add the link), `src/components/page-container.tsx`, `src/components/ui/select.tsx`, `src/components/ui/table.tsx`, `src/components/ui/empty.tsx`

## Files this item creates / edits

- `src/app/invoices/page.tsx` (create — server component)
- `src/components/invoices/invoices-data-table.tsx` (create — `"use client"` react-table)
- `src/components/invoices/filter-invoices.ts` (create — pure helper)
- `src/components/invoices/filter-invoices.test.ts` (create — unit test)
- `src/components/app-header.tsx` (edit — add `{ href: "/invoices", label: "Invoices" }` to `NAV`)
- `scripts/liveness-gate.mjs` (edit — register `/invoices` + its status-filter interaction in `ROUTES`; **sole gate editor for this epic** so P9 stays parallel-safe)

## Implementation notes

- **Server page:** `export const dynamic = "force-dynamic"`, `export const metadata = { title: "Invoices" }`. Load `listInvoices()` and `listOwners()`; pass both to the client table. Header: `PageContainer` title `"Invoices"`, description = count, an action linking to `/invoices/new` (a `Button asChild` wrapping `<Link href="/invoices/new">`).
- **filter-invoices.ts:** `export function filterInvoices(invoices: InvoiceWithBalance[], opts: { status: InvoiceStatus | "all"; ownerId?: string | "all" }): InvoiceWithBalance[]` — filters on `derivedStatus` (the value shown), and on `ownerId` when not `"all"`. Pure, no React. Colocated test covers `"all"` passthrough, a status match, and an owner match.
- **Client table (mirror `bookings-data-table.tsx` exactly for performance):**
  - Build an `ownerMap = useMemo(() => new Map(owners.map(o => [o.id, o])), [owners])`.
  - `statusFilter` state (`InvoiceStatus | "all"`), default `"all"`. Apply `filterInvoices` inside a `useMemo` keyed on `[invoices, statusFilter]`.
  - Derive `rows` with `useMemo` and `columns` with `useMemo` (stable references — react-table re-renders unboundedly if `data`/`columns` are fresh arrays each render; this is the exact freeze the liveness gate exists to catch — see the bookings table comments).
  - Columns: Owner (name via `ownerMap`, link to `/invoices/[id]`), Issued (`formatCents`? no — date via `date-fns`, or "—" when null), Due (date or "—"), Total (`formatCents(totalCents)`), Balance (`formatCents(balanceCents)`), Status (`<InvoiceStatusBadge status={row.original.derivedStatus} />`), and an actions cell (View → `/invoices/[id]`).
  - **Status filter control:** a shadcn `Select` with `aria-label="Filter by status"` and options `All statuses, Draft, Sent, Paid, Overdue, Void`. This is the control the liveness gate will drive (see below).
  - Empty state: friendly copy when `rows.length === 0` ("No invoices match this filter…").
- **Nav:** insert the Invoices link into `NAV` in a sensible position (after Bookings). Do not change the active-link logic.
- **Liveness wiring (this item is the sole gate editor in P9):** add the `/invoices` entry below to `scripts/liveness-gate.mjs`'s `ROUTES` so `pnpm liveness` drives the status filter. The sibling P9 items (W9.2/W9.3/W9.4) must **not** edit this file — a second editor would make the overlap detector serialize the whole parallel phase. They prove their own responsiveness via a Playwright runtime check plus a green `pnpm liveness` (no freeze regression). Use `aria-label="Filter by status"` so the gate's `{ role: "combobox", name: "Filter by status" }` interaction resolves (matching the bookings entry).

## Reference template

`scripts/liveness-gate.mjs` `ROUTES` addition (mirror the existing `/bookings` entry):

```js
{ path: "/invoices", interactions: [
    { label: "open status filter", role: "combobox", name: "Filter by status" },
] },
```

## Acceptance criteria

- [ ] `/invoices` renders a table of seeded invoices with Owner, Total (`formatCents`), Balance (`formatCents`), and an `InvoiceStatusBadge` per row, plus a live row count
- [ ] the status `Select` filters rows to the chosen **derived** status (e.g. selecting "Overdue" shows only overdue invoices); clearing back to "All statuses" restores the full set — verified at runtime (Playwright sees the row set change)
- [ ] empty state copy shows when a filter matches nothing
- [ ] the `/invoices` link appears in the top nav and highlights as active on the route
- [ ] `data` and `columns` are memoized (stable references) — no render-thrash freeze
- [ ] **liveness: every interactive control (the status filter `Select`, row action menus) opens and the route stays responsive; `pnpm liveness` exits 0** — and `/invoices` is exercised by the gate's "open status filter" interaction specifically
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes (incl. `filter-invoices.test.ts`)

## Out of scope

- No detail page, no create form, no dashboard card (W9.2 / W9.3 / W9.4).
- No delete/void action wired here unless trivial — keep the list read-focused; mutations live on the detail page.
- Do not edit `app/page.tsx` (W9.4 owns it) or any other page.
- Do not edit `src/components/ui/*` primitives — wrap them (rule 6).
