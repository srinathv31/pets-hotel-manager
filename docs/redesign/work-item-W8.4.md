# W8.4 — `InvoiceStatusBadge` shared presentational component

**Phase:** P8
**Depends on:** W7.1 (needs the `InvoiceStatus` type only)
**Parallel-safe within phase:** yes (with W8.1, W8.2, W8.3 — disjoint files)

## Goal

Produce the one shared UI primitive the three P9 pages all render: a status badge that maps an `InvoiceStatus` to a labelled, theme-tokened shadcn `Badge`. It lives in P8 (one phase earlier than its consumers) so the parallel P9 pages can import it across a merge barrier instead of racing to create it. Producer of contract **C13**.

## Inputs to read before writing code

- `docs/redesign/contracts.md` (C13 — signature + suggested variant mapping)
- `src/components/bookings/booking-status-badge.tsx` (the exact pattern to mirror: a `Record<Status, {label, variant}>` rendered through `Badge`)
- `src/components/ui/badge.tsx` (available variants: `default | secondary | destructive | outline`)
- `src/lib/schemas.ts` (`InvoiceStatus`)

## Files this item creates / edits

- `src/components/invoices/invoice-status-badge.tsx` (create)

## Implementation notes

- Pure presentational, server-component-safe (no `"use client"`, no hooks, no state) — identical structure to `booking-status-badge.tsx`.
- `const STATUS_CONFIG: Record<InvoiceStatus, { label: string; variant: "outline" | "default" | "secondary" | "destructive" }>` with all five keys: `draft` (Draft, `outline`), `sent` (Sent, `default`), `paid` (Paid, `secondary`), `overdue` (Overdue, `destructive`), `void` (Void, `outline`). Tune labels/variants to the warm theme — but cover all five keys so the `Record` is exhaustive (TS strict will flag a missing key).
- `export function InvoiceStatusBadge({ status }: { status: InvoiceStatus })` returns `<Badge variant={config.variant}>{config.label}</Badge>`.
- Theme tokens / `Badge` variants only — no hex, no inline color (rules 7, C13). The component renders an already-**derived** status; it must not import or call `deriveInvoiceStatus`.

## Acceptance criteria

- [ ] `src/components/invoices/invoice-status-badge.tsx` exports `InvoiceStatusBadge({ status }: { status: InvoiceStatus })` (matches C13)
- [ ] `STATUS_CONFIG` is an exhaustive `Record<InvoiceStatus, …>` — all five statuses map to a label + a valid `Badge` variant; no hex / inline color
- [ ] component is server-safe (no `"use client"`, no hooks) and renders through the shadcn `Badge`
- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes (exhaustiveness holds)
- [ ] `pnpm test` passes

## Out of scope

- No status **derivation** here — the badge takes a derived status as a prop (that logic is W7.1's `deriveInvoiceStatus`, called in `queries.ts`).
- No list/detail/dashboard wiring — that is P9.
- Do not edit `src/components/ui/badge.tsx` or any other `ui/` primitive (rule 6) — wrap, don't modify.
