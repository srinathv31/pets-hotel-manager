# W4.1 — Dashboard (`/`)

**Phase:** P4
**Depends on:** W3.1
**Parallel-safe within phase:** yes (with W4.2, W4.3, W4.4)

## Goal

Replace the placeholder `/` route with a polished dashboard. After this item, opening the app on the day of the workshop shows today's arrivals, today's departures, current occupancy (X of 8 rooms), and the 5 most recent bookings.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 7, 11)
- `docs/redesign/contracts.md` (C6 — page container, C7 — query helpers)
- `src/lib/queries.ts` (use `listBookings`, `listRooms`, `listPets`)
- `src/components/page-container.tsx` (built in W3.1)
- `src/components/ui/card.tsx`
- `src/components/ui/badge.tsx`
- `src/components/ui/empty.tsx` (use for empty states)
- `src/components/ui/skeleton.tsx`

## Files this item creates / edits

- `src/app/page.tsx` (edit — replace placeholder with dashboard)
- `src/components/dashboard/stat-card.tsx` (create)
- `src/components/dashboard/arrivals-card.tsx` (create)
- `src/components/dashboard/departures-card.tsx` (create)
- `src/components/dashboard/recent-bookings-table.tsx` (create)

## Implementation notes

### Strategy: server component, no `fetch`

The dashboard is a server component that imports `listBookings`, `listRooms`, `listPets` from `@/lib/queries` directly. No `fetch("/api/...")` from the server — that's wasteful in a Next.js context and per C7 server components are allowed (and encouraged) to call queries directly.

Date comparisons: today's date in `yyyy-MM-dd` form via `format(new Date(), "yyyy-MM-dd")` from `date-fns`.

### Layout

```
┌──────────────────────────────────────────────────────┐
│ Dashboard                                            │
│ A view of today's pet hotel activity.                │
├─────────────┬─────────────┬─────────────┬────────────┤
│  Arrivals   │ Departures  │  Occupancy  │  (empty)   │
│  3 today    │  2 today    │  4 / 8      │            │
├─────────────┴─────────────┴─────────────┴────────────┤
│ Today's arrivals (table)        │ Today's departures │
│  ...                            │   ...              │
├─────────────────────────────────┴────────────────────┤
│ Recent bookings (last 5)                             │
│  ...                                                 │
└──────────────────────────────────────────────────────┘
```

Three stat cards in a row (responsive grid: 1 col on mobile, 3 on `md+`). Then two-column section with arrivals + departures. Then a full-width table for the 5 most recent bookings (ordered by `check_in DESC`).

### Stat cards

Use shadcn `Card`. Icon from `lucide-react` (e.g., `PlaneTakeoff`, `PlaneLanding`, `BedDouble`). Big number, small label, optional muted-foreground caption.

### Arrivals / Departures

Filter `listBookings()` in-process:

- **Arrivals today**: `b.checkIn === today && (b.status === "confirmed" || b.status === "checked_in")`
- **Departures today**: `b.checkOut === today && b.status !== "cancelled"`

Each row shows: pet name (link to `/pets/[id]`), owner name, room name, time-of-day if you want flavor (skip if cluttered).

### Occupancy

`occupied = bookings.filter(b => b.status === "checked_in").map(b => b.roomId).unique().length`. Display as `${occupied} / ${rooms.length}`.

### Empty states

Each card uses `<Empty>` (from shadcn) with friendly copy when its list is zero:

- "No arrivals today — quiet morning at the hotel."
- "No departures today — all guests staying put."

### Recent bookings table

5 rows max. Columns: Pet, Owner, Room, Check-in, Check-out, Status (Badge with variant by status).

### Loading

Server components don't need client-side loading skeletons, but if any sub-component does data fetching that could be slow, wrap it in `<Suspense fallback={<Skeleton />}>`. For this page, all queries are synchronous SQLite reads — no Suspense needed.

## Reference template

Use the existing warm theme. Cards should feel inviting — soft borders (`border-border`), subtle hover state, generous padding (`p-6`). Stat-card numbers should be in the serif font for personality (`font-serif text-4xl`).

## Acceptance criteria

- [x] `src/app/page.tsx` is a server component that uses `<PageContainer title="Dashboard" description="..." />`
- [x] Three stat cards render: Arrivals today, Departures today, Occupancy
- [x] "Arrivals today" card lists at least 1 row given the seed (per W1.2 acceptance criterion #5)
- [x] "Departures today" card lists at least 1 row given the seed
- [x] Occupancy shows `${n} / 8` where n is the count of distinct rooms with checked-in bookings
- [x] Recent bookings table shows exactly 5 rows ordered by check-in descending
- [x] Pet names in any table cell are clickable and link to `/pets/[id]`
- [x] Each card with a list has a friendly empty state for the zero-data case (verify by temporarily filtering data to nothing — no need to commit that test)
- [x] Page has no console errors when loaded in the browser
- [x] **Runtime check via Playwright MCP:** loading `/` shows headings "Dashboard", "Arrivals today", "Departures today", "Occupancy", and at least 1 visible booking row
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes (pre-existing errors in out-of-scope files; my files are clean)

## Out of scope

- Do **not** build a charts panel (the brief doesn't ask for it; it would distract on screen share)
- Do **not** add filtering controls — that's the bookings page
- Do **not** call `fetch("/api/...")` from the server component — use `@/lib/queries` directly
- Do **not** mutate any data on this page — read-only
