# W4.4 — Rooms list (`/rooms`)

**Phase:** P4
**Depends on:** W3.1
**Parallel-safe within phase:** yes (with W4.1, W4.2, W4.3)

## Goal

Build `/rooms`: a card-grid view of all 8 rooms with current occupancy status. After this item, a participant can see at a glance which rooms are occupied right now and by which pet.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 7, 11)
- `docs/redesign/contracts.md` (C6 — page container, C7 — query helpers)
- `src/lib/queries.ts` (`listRooms`, `listBookings`, `listPets`)
- `src/components/ui/card.tsx`, `badge.tsx`, `empty.tsx`

## Files this item creates / edits

- `src/app/rooms/page.tsx` (create — server component)
- `src/components/rooms/room-card.tsx` (create — server component)

## Implementation notes

### `/rooms/page.tsx`

Server component:

```ts
const rooms = listRooms();
const pets = new Map(listPets().map((p) => [p.id, p]));
const bookings = listBookings();
const today = format(new Date(), "yyyy-MM-dd");

const currentByRoom = new Map<string, Booking>();
for (const b of bookings) {
  if (b.status === "checked_in" && b.checkIn <= today && b.checkOut >= today) {
    currentByRoom.set(b.roomId, b);
  }
}
```

Render a 2-column-on-md / 3-column-on-lg responsive grid of `<RoomCard>`.

### `RoomCard`

Each card shows:

- Room name (serif h2)
- Tier badge (Kennel / Suite / Villa) — distinct visual weight per tier (kennel = secondary, suite = outline, villa = primary/terracotta accent)
- Capacity icon row — e.g. `<BedDouble>` × capacity
- Occupancy line:
  - If occupied today: "Currently hosting **{pet.name}** until {checkOut}" — pet name links to `/pets/[id]`
  - If empty: "Available" in muted text with a small green dot indicator

Order: villa first, then suites, then kennels (visually descend by tier).

### Tier ordering helper

```ts
const TIER_ORDER: Record<RoomTier, number> = { villa: 0, suite: 1, kennel: 2 };
const ordered = [...rooms].sort(
  (a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier],
);
```

### Empty case

There's always 8 rooms in the seed, so the page never renders empty. Skip the page-level empty state. Per-room "Available" copy covers the empty-occupancy case.

## Acceptance criteria

- [ ] `/rooms` renders 8 cards (4 kennel, 3 suite, 1 villa)
- [ ] Cards are ordered villa → suite → kennel
- [ ] Rooms with a `checked_in` booking that includes today show the pet name and the check-out date
- [ ] Rooms without a current booking show "Available"
- [ ] Pet name on an occupied room links to `/pets/[id]`
- [ ] Tier is rendered as a colored Badge differentiating villa / suite / kennel
- [ ] **Runtime check via Playwright MCP:** at `/rooms`, page shows 8 room name headings; at least one shows "Available" and at least one shows "Currently hosting"
- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes

## Out of scope

- Do **not** add room CRUD UI — brief is read-only
- Do **not** add a calendar / availability heat-map — out of scope
- Do **not** edit `src/lib/queries.ts` or any API route
