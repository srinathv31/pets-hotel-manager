# Phase P4 — QA pass 1

**Counts:** 0 critical · 1 major · 4 minor (5 total).
**Recommendation:** ready to advance to P5 once D1 is addressed. The four pages all render, navigate, mutate, and reflect data correctly; the remaining items are visual polish and one upstream issue (W2.2 photo-fetch) that manifests in P4.

## Static check summary

| Check                    | Result                                                 |
| ------------------------ | ------------------------------------------------------ |
| `pnpm exec tsc --noEmit` | PASS (exit 0)                                          |
| `pnpm build`             | PASS (Next.js 16.2.6, 13/13 pages compiled, no errors) |

> Note: `/`, `/bookings`, `/pets`, `/rooms` all build as `○ (Static)`. See D5 — minor production-mode caveat. Not a workshop blocker (workshop runs `pnpm dev`).

## Runtime probe summary

| Work-item | Page             | Acceptance criteria verified                                                                                                                                                                                                                                                | Result                         |
| --------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| W4.1      | `/`              | Title/description, three stat cards, Arrivals/Departures lists with pet→/pets/[id] links, occupancy `5 / 8`, recent bookings table sorted by check-in DESC                                                                                                                  | PASS                           |
| W4.2      | `/bookings`      | 20-row DataTable, filter combobox for status & room, date-range pickers, "New booking" Dialog opens with all 6 fields (Pet, Room, Check-in, Check-out, Status, Notes), pet-cell links to /pets/[id], formatted dates `MMM d, yyyy`, status badge variants, actions dropdown | PASS                           |
| W4.2      | `/bookings/[id]` | Detail summary card + edit form + pet info card; 404 path returns Next.js not-found page                                                                                                                                                                                    | PASS                           |
| W4.3      | `/pets`          | 30 pet cards in responsive grid, photos rendered via `next/image`, species badge, whole card links to detail                                                                                                                                                                | PASS (1 major defect — see D1) |
| W4.3      | `/pets/[id]`     | Pet name `<h1>`, owner card with mailto, booking history ordered by check-in DESC, empty state copy                                                                                                                                                                         | PASS (2 minor — see D3, D4)    |
| W4.4      | `/rooms`         | 8 cards ordered villa→suite→kennel, current pet name links + check-out date for occupied, "Available" indicator for empty                                                                                                                                                   | PASS                           |

## Integration-seam probes (contracts)

| Contract                  | Probe                                                                                                                                                                                                  | Result |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| C1 (Zod shapes)           | `/api/bookings`, `/api/pets`, `/api/owners`, `/api/rooms` return objects with exactly the camelCase keys from the schemas (`checkIn`, `ownerId`, `photoUrl`, etc.); dates match ISO `YYYY-MM-DD` regex | PASS   |
| C3 (error envelope)       | Invalid POST → 400 with `{error, details}`; GET nonexistent → 404 with `{error}`                                                                                                                       | PASS   |
| C4 (bookings filters)     | `?status=cancelled` → 2 rows, `?roomId=…` → 3 rows, `?from=2026-06-01` → 2 rows; all consistent with full-list count of 20                                                                             | PASS   |
| C6 (page container)       | `<AppHeader>` + `<PageContainer>` mounted on all four routes with correct active-link highlighting                                                                                                     | PASS   |
| C7 (server query helpers) | All four server-component pages import from `@/lib/queries` (no server-side fetch to `/api/...`)                                                                                                       | PASS   |
| C8 (workshop anchor)      | `// TODO: validate room availability` literal present in both `route.ts` files (lines 52 and 37); two overlapping bookings on same room both returned 201                                              | PASS   |

## Screenshots index

| Surface        | File                                                        |
| -------------- | ----------------------------------------------------------- |
| Dashboard `/`  | docs/redesign/phase-P4-qa-screenshots/01-dashboard.png      |
| Bookings list  | docs/redesign/phase-P4-qa-screenshots/02-bookings-list.png  |
| Booking detail | docs/redesign/phase-P4-qa-screenshots/04-booking-detail.png |
| Pets list      | docs/redesign/phase-P4-qa-screenshots/05-pets-list.png      |
| Pet detail     | docs/redesign/phase-P4-qa-screenshots/06-pet-detail.png     |
| Rooms          | docs/redesign/phase-P4-qa-screenshots/07-rooms.png          |

## Defects

---

## D1 — All dogs share one photo URL; all cats/other share another

**Severity:** major
**Likely originating work-item(s):** W2.2 (surfaces in W4.3)
**Type:** integration-seam
**Screenshot:** docs/redesign/phase-P4-qa-screenshots/05-pets-list.png

### Observed

`/api/pets` returns 30 pets but only **2 unique** `photoUrl` values:

- `https://images.dog.ceo/breeds/labradoodle/labradoodle-forrest.jpg` → applied to **19** dog rows
- `https://cdn2.thecatapi.com/images/779.jpg` → applied to **9** cat rows + **2** other-species rows

Database (`./data/pet-hotel.db`) confirms the duplicates are persisted, so every subsequent read shows the same identical photo for almost every dog and every cat. The /pets grid renders 30 cards but visually shows the same two images repeating.

### Expected

Per the brief and contract C5: each pet, on first read, calls Dog CEO (`/api/breeds/image/random`) or TheCatAPI (`/v1/images/search`) and gets a unique random photo URL persisted to `pets.photo_url`. Workshop rule 11 ("Polished UI is mandatory … repo will be on screen-share") implies visually-distinct pet thumbnails.

### Reproduction

1. From a fresh seed: `pnpm seed:reset && pnpm seed`
2. `pnpm dev` and navigate to `/pets`
3. Visual inspection: 19 dogs all show the same labradoodle photo; 11 cats/others show the same gray cat
4. Confirm in DB: `sqlite3 data/pet-hotel.db "SELECT species, photo_url, COUNT(*) FROM pets GROUP BY species, photo_url"` → 2 distinct URLs

### Notes

Root cause is almost certainly **Next.js 16's default fetch caching/dedupe**. `Promise.all(pets.map(ensurePetPhoto))` in `src/app/pets/page.tsx:60` fires ~30 concurrent fetches that hit the same two URLs (`dog.ceo/api/breeds/image/random` and `api.thecatapi.com/v1/images/search`). Next.js de-duplicates identical inflight `fetch()` calls within a single request, so all parallel calls resolve with the same response, and every pet then persists that one shared URL.

Fix recommendation: in `src/lib/pet-photo.ts:19,27`, pass `cache: "no-store"` (or `next: { revalidate: 0 }`) to opt out of the fetch cache, or add a unique cache-busting query param per call (e.g. `?_=${pet.id}`). The contract C5 description ("Network call. Returns null on failure.") is unchanged — only the fetch options need updating. This is a small, isolated change in `src/lib/pet-photo.ts`; the P4 UI code does not need to change.

---

## D2 — Three dashboard stat-cards use the same icon

**Severity:** minor · **Origin:** W4.1 · **Type:** visual-drift
**Observed:** Arrivals today, Departures today, and Occupancy stat-cards all render the same `BedDouble` lucide icon (see `src/app/page.tsx:56,66,72`).
**Expected:** Per W4.1 implementation note ("Icon from `lucide-react` (e.g., `PlaneTakeoff`, `PlaneLanding`, `BedDouble`)"), each stat-card should use a differentiated icon — e.g. PlaneLanding for Arrivals, PlaneTakeoff for Departures, BedDouble for Occupancy. The Arrivals/Departures _list_ cards below already use `PlaneLanding` / `PlaneTakeoff`; the top stat row should match.
**Fix hint:** In `src/app/page.tsx`, import `PlaneLanding`/`PlaneTakeoff` and pass them to the corresponding `StatCard` `icon` props.

---

## D3 — Booking dates render as raw ISO on dashboard and pet detail

**Severity:** minor · **Origin:** W4.1, W4.3 · **Type:** visual-drift
**Observed:** Dashboard "Recent bookings" table shows `2026-06-01` / `2026-06-08` (raw ISO). Pet detail booking history shows `2026-04-12 → 2026-04-17`. The `/bookings` list, by contrast, formats dates as `Jun 1, 2026` via `date-fns format(parseISO(...), "MMM d, yyyy")`.
**Expected:** Per workshop rule 11 (polished UI) and consistency with `/bookings`, the same date format should be used wherever a booking date appears.
**Fix hint:** In `src/components/dashboard/recent-bookings-table.tsx:119,122` and `src/components/pets/pet-booking-history.tsx:63`, swap the raw string for `format(parseISO(booking.checkIn), "MMM d, yyyy")`. (Rooms page "until 2026-05-12" can stay raw or be updated for consistency.)

---

## D4 — Booking status label is lowercase on pet detail, inconsistent with rest of app

**Severity:** minor · **Origin:** W4.3 · **Type:** visual-drift
**Observed:** Pet detail booking history renders status as `checked out`, `checked in` (lowercase, via `booking.status.replace("_", " ")` in `src/components/pets/pet-booking-history.tsx:72`). Everywhere else in the app — `/bookings` list, `/bookings/[id]` summary, dashboard recent-bookings — the label is title-cased (`Checked out`, `Checked in`) and uses the shared `BookingStatusBadge` component (`src/components/bookings/booking-status-badge.tsx`).
**Expected:** Consistent title-cased labels. The brief's "status badge" line in W4.3 doesn't forbid reusing `BookingStatusBadge`, and reusing it gives free visual parity.
**Fix hint:** Replace the inline `<Badge>` + `STATUS_VARIANT` map in `pet-booking-history.tsx` with `<BookingStatusBadge status={booking.status} />`. Same recommendation applies to `recent-bookings-table.tsx` (`src/components/dashboard/recent-bookings-table.tsx:124-131`), which re-implements the same map.

---

## D5 — All four P4 routes prerender as static; production builds freeze "today" and DB snapshot

**Severity:** minor · **Origin:** W4.1, W4.2 (list), W4.3 (list), W4.4 · **Type:** runtime-criterion
**Observed:** `pnpm build` reports `/`, `/bookings`, `/pets`, `/rooms` as `○ (Static)`. None of the P4 page files declare `export const dynamic = "force-dynamic"`, await any dynamic API (`headers`, `cookies`, `searchParams`), or use cache-component directives. SQLite reads through better-sqlite3 don't trigger dynamic rendering, so a production build captures the build-time DB snapshot and the build-time `today`. In dev mode (`pnpm dev`, which is the workshop scenario), everything renders fresh per request and the issue does not manifest.
**Expected:** For pages whose content depends on "today" (W4.1 dashboard) or live DB state (all four), production builds should re-render per request. Per AGENTS.md rule 1, `node_modules/next/dist/docs/` should be consulted for the canonical Next.js 16 mechanism (likely `export const dynamic = "force-dynamic"` at the top of each page, or — if cache components are introduced — explicit `'use cache'`/`cacheLife` choices).
**Fix hint:** Add `export const dynamic = "force-dynamic";` to `src/app/page.tsx`, `src/app/bookings/page.tsx`, `src/app/pets/page.tsx`, `src/app/rooms/page.tsx`. Acceptable to defer if the workshop only ever runs `pnpm dev`, but flagging since rule 1 prompts re-checking Next 16 defaults.
