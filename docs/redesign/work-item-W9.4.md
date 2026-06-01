# W9.4 — Dashboard "Outstanding balances" card on `/`

**Phase:** P9
**Depends on:** P8 complete (reads enriched invoices via `listInvoices`)
**Parallel-safe within phase:** yes (with W9.1, W9.2, W9.3 — only this item edits `app/page.tsx`)

## Goal

Surface invoicing on the home dashboard with an "Outstanding balances" card: the count and summed balance of all unpaid invoices, and a short list of the most outstanding ones (owner + balance + derived-status badge), each linking to its detail page. Empty state when nothing is owed. This closes the loop so a staffer lands on `/` and immediately sees money owed.

## Inputs to read before writing code

- `node_modules/next/dist/docs/` — server components in Next.js 16
- `docs/redesign/contracts.md` (C9 `InvoiceWithBalance`, C10 `formatCents`, C11 `listInvoices`, C13 badge)
- `src/app/page.tsx` (the dashboard — add the card without disturbing the existing stat cards / arrivals / departures / recent-bookings layout)
- `src/components/dashboard/arrivals-card.tsx` (the card + `Empty` state pattern to mirror), `src/components/dashboard/stat-card.tsx`, `src/components/ui/card.tsx`, `src/components/ui/empty.tsx`

## Files this item creates / edits

- `src/components/dashboard/outstanding-balances-card.tsx` (create — server component, mirrors `arrivals-card.tsx`)
- `src/app/page.tsx` (edit — load invoices + owners, render the new card in the dashboard grid)

## Implementation notes

- **Data (in `page.tsx`):** call `listInvoices()` (and reuse the already-loaded `owners`). Compute "outstanding" = invoices whose `derivedStatus` is `sent` or `overdue` (i.e. `balanceCents > 0` and not `paid`/`draft`/`void`). Sort by `balanceCents` desc; take the top ~5 for the list. Pass `outstanding` (full set, for the count + sum) and `owners` to the card — or compute the summary in `page.tsx` and pass primitives. Keep `page.tsx`'s existing `Promise.all`/filter structure intact; add invoices alongside.
- **Card (`outstanding-balances-card.tsx`):** mirror `arrivals-card.tsx`. Header: a `lucide-react` icon (e.g. `Receipt` or `Wallet`) + "Outstanding balances". Body: a summary line ("{n} unpaid · {formatCents(totalOutstanding)} owed"), then a `divide-y` list of the top outstanding invoices — owner name (link to `/invoices/[id]`), `formatCents(balanceCents)`, and `<InvoiceStatusBadge status={inv.derivedStatus} />`. `Empty` state ("All settled — no outstanding balances") when the set is empty.
- **Placement:** add the card to the dashboard grid in a way that reads well (e.g. a new row, or alongside the recent-bookings table). Do not remove or restructure the existing stat-cards / arrivals / departures / recent-bookings sections — only add.
- All money via `formatCents` (rule 17). Theme tokens only (rule 7). Server component — no `"use client"`.

## Acceptance criteria

- [ ] `/` renders an "Outstanding balances" card showing the count and summed `formatCents` balance of unpaid (`sent` + `overdue`) invoices, plus a top-N list with owner, balance, and `InvoiceStatusBadge`, each linking to `/invoices/[id]`
- [ ] the card shows a friendly empty state when no invoice is outstanding (verify by reasoning about seed data or temporarily filtering)
- [ ] the existing dashboard sections (stat cards, arrivals, departures, recent bookings) still render unchanged — verified at runtime (Playwright sees both the old sections and the new card)
- [ ] all money rendered via `formatCents`; no raw cents or hand-built `$` strings
- [ ] **liveness: the dashboard route stays responsive and every interactive control on it opens; `pnpm liveness` exits 0** (the `/` route is already in the gate's `ROUTES`)
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes

## Out of scope

- No list/detail/create surfaces (W9.1 / W9.2 / W9.3).
- Do not restructure or restyle the existing dashboard cards — additive only.
- Do not edit `app-header.tsx` (W9.1 owns the nav edit) or any route other than `app/page.tsx`.
- Do not edit `src/components/ui/*` primitives (rule 6).
- Do not edit `scripts/liveness-gate.mjs` — W9.1 is its sole editor this phase. The `/` route is already in the gate; prove responsiveness via a Playwright runtime check + a green `pnpm liveness`.
