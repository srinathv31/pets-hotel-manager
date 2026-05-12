# W5.2 — Pre-seeded PR branch with three intentional rough edges

**Phase:** P5
**Depends on:** P4 complete (the rough-edged feature must build on the finished UI)
**Parallel-safe within phase:** yes (with W5.1, W5.3) — but **only this item touches git branches**

## Goal

Create a separate git branch (`pr/add-booking-notes`) that ships a small, otherwise-plausible feature with **three intentional rough edges**: a missing null check, an accessibility miss, and a performance issue. Sri opens the draft PR on GitHub manually before the session; the live "AI-assisted PR review" segment uses this PR as the target.

After this item, `git branch --list 'pr/*'` shows the branch, the branch builds and runs, and the rough edges are documented in `docs/session-1-fallback.md` so the instructor knows what the AI should catch.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rule 11 — polish; this item intentionally violates parts of that)
- The "The pre-made draft PR" section of the build spec
- `src/lib/queries.ts` (use `listBookings`, `getPet`)
- `src/app/pets/[id]/page.tsx` (built by W4.3 — this item adds an "Upcoming bookings" section)

## Files this item creates / edits

**On branch `pr/add-booking-notes` only:**

- `src/components/pets/upcoming-bookings.tsx` (create — the rough-edged component)
- `src/app/pets/[id]/page.tsx` (edit — mount `<UpcomingBookings>`)

> Note: this item creates a branch. The flow is:
>
> 1. From `main`, run `git checkout -b pr/add-booking-notes`
> 2. Make the changes below, commit with a single descriptive commit
> 3. `git checkout main` to leave the workspace clean
> 4. **Do not push** — Sri pushes and opens the draft PR manually before the session
>
> If your harness can't switch branches (work-item executor sometimes won't), instead write the rough-edged files into `docs/redesign/pr-fixture/` as a side-by-side fixture, and document in your acceptance summary that Sri must manually copy them onto a new branch. Prefer the branch path; the fixture path is a fallback.

## Implementation notes

### The feature: "Upcoming bookings on pet profile"

A new card on `/pets/[id]` that lists the pet's upcoming (`status === "confirmed"` and `checkIn >= today`) bookings. It looks plausible — a junior dev's first PR — but contains three intentional issues.

### Rough edge 1 — missing null check (correctness)

The component takes `bookings` filtered for the pet. If a pet has zero upcoming bookings, the code crashes because it tries to read `.length` on `bookings[0]` (or accesses a property of `undefined`). Concretely:

```tsx
export function UpcomingBookings({ bookings }: { bookings: Booking[] }) {
  const next = bookings[0]; // undefined if empty
  return (
    <Card>
      <CardHeader>
        <CardTitle>Upcoming stays</CardTitle>
        <CardDescription>
          Next visit on {format(new Date(next.checkIn), "MMM d")}{" "}
          {/* CRASH if next is undefined */}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {bookings.map((b) => (
          <BookingRow key={b.id} booking={b} />
        ))}
      </CardContent>
    </Card>
  );
}
```

To trigger the bug, point `/pets/[id]` at a pet with no upcoming bookings. The seed has at least one such pet (any pet whose only bookings are in the past).

### Rough edge 2 — accessibility miss

The `BookingRow` action is an icon-only button with no accessible name. e.g. a "delete" or "info" `<button>` with just a `<Trash />` icon and no `aria-label`, no `<span className="sr-only">`. Screen-readers see "button" with no context.

```tsx
<button onClick={() => removeBooking(b.id)} className="...">
  <Trash className="size-4" />
</button>
```

(The handler can be a stub — `function removeBooking(_id: string) { /* TODO */ }`. The point is the missing label, not the wired action.)

### Rough edge 3 — performance issue

The page fetches **all** bookings then filters client-side, instead of querying by `petId` server-side:

```tsx
// In src/app/pets/[id]/page.tsx — the diff this PR introduces
const allBookings = listBookings();
const upcomingForPet = allBookings.filter(
  (b) => b.petId === pet.id && b.status === "confirmed" && b.checkIn >= today,
);
<UpcomingBookings bookings={upcomingForPet} />;
```

The fix would be to add a `petId` filter to `listBookings` (or use a new query helper) so SQLite returns only the relevant rows. With 20 bookings the perf impact is invisible; with 20,000 it isn't. The reviewer should call this out as a code-shape issue.

> Note: `listBookings` per W1.1 doesn't currently support `petId` filter. That's actually OK for the seam — the rough-edge code does the bad thing precisely because the helper doesn't. The fix in the live demo can either extend the helper or use a one-off prepared statement.

### Commit message

A single commit, plausible:

```
Add upcoming bookings section to pet profile

Shows the pet's next confirmed stays in a card on /pets/[id]. Surfaces
the next check-in date in the card header for quick scanning.
```

Use `git commit -m` with a HEREDOC per repo conventions.

### Note on `docs/session-1-fallback.md`

W5.2 does **not** edit `docs/session-1-fallback.md`. The PR-review spoilers content lives in W5.3, which is the sole owner of that file. The three rough-edge specs above are the source of truth W5.3 references when writing the spoilers section. Keep them precise — if you change which lines carry the bugs (e.g. swap the a11y miss to a different button), update [[work-item-W5.3]] in lockstep before either item lands.

## Acceptance criteria

- [x] Branch `pr/add-booking-notes` exists locally (verify: `git branch --list 'pr/*'`)
- [x] On that branch, `src/components/pets/upcoming-bookings.tsx` exists and contains the null-deref bug at the `next.checkIn` line
- [x] On that branch, the icon button in `BookingRow` has no `aria-label`
- [x] On that branch, `src/app/pets/[id]/page.tsx` calls `listBookings()` and filters in JS by `petId`
- [x] On that branch, `pnpm typecheck` and `pnpm lint` pass (the rough edges are runtime / a11y / perf — not type errors)
- [x] On that branch, `pnpm dev` boots and `/pets/[id]` for a pet with upcoming bookings renders without errors
- [x] On that branch, `/pets/[id]` for a pet with zero upcoming bookings throws the expected runtime error (verify in browser console)
- [x] Working tree is back on `main` after the item completes
- [x] No changes whatsoever on `main` from this item — all edits live on the `pr/add-booking-notes` branch only

## Out of scope

- Do **not** push the branch — Sri pushes manually
- Do **not** open the PR via `gh pr create` — Sri opens the draft on GitHub
- Do **not** seed any _fourth_ rough edge — three is the curriculum
- Do **not** add tests on this branch — the live demo is reviewing un-tested code, which is part of the lesson
- Do **not** modify any files on `main` — the docs spoilers section is owned by W5.3
