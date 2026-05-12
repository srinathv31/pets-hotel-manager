# Session 1 — Fallback Scripts and PR Review Spoilers

Use this document when the live AI returns something unusable. For each of the three critical prompts below, a "known-good" version of the output is provided that the instructor can read aloud or paste into the chat.

**Important:** If you use a fallback output, tell participants explicitly: _"Let me show you what good looks like"_ — and paste the version below. Do not pretend it came from the live AI. Transparency about the fallback is part of the lesson.

---

## Rehearsed AI outputs

### Fallback for Prompt #2 — Plan-mode output

If the AI's plan is vague, misses edge cases, or doesn't end with an approval prompt, read this version:

---

_Proposed plan for room-availability validation:_

**Files I'll touch:**

- `src/lib/overlap.ts` (new) — pure helper that takes a list of existing bookings and a candidate interval and returns whether there is a conflict.
- `src/app/api/bookings/route.ts` — POST handler: after Zod parse, before insert, call the overlap helper. Return 409 if conflict.
- `src/app/api/bookings/[id]/route.ts` — PATCH handler: same check, but exclude the booking being edited from the comparison set.
- `src/lib/overlap.test.ts` (new) — unit tests for the helper.

**Overlap algorithm:**

Two date intervals [A.checkIn, A.checkOut) and [B.checkIn, B.checkOut) overlap if and only if:

```
A.checkIn < B.checkOut  AND  A.checkOut > B.checkIn
```

Strict inequalities on both sides. This means if A.checkOut equals B.checkIn (same-day turnover), the condition is false — no conflict. This is the industry-standard rule.

**Self-exclusion:**

When validating a PATCH on booking ID `X`, I'll query `listBookings({ roomId })` and filter out the row where `id === X` before running the overlap check. Otherwise editing a booking's dates always triggers a false conflict.

**Test cases (at least 4):**

1. No overlap — booking A ends before booking B starts — expect no conflict.
2. Full overlap — booking B is entirely within booking A's dates — expect conflict.
3. Partial overlap — booking A starts before booking B but ends during it — expect conflict.
4. Transition day — booking A checkOut equals booking B checkIn — expect no conflict.
5. Self-edit — editing booking A's dates against its own room slot (excluded from check) — expect no conflict.

Approve to implement, or tell me what to change.

---

### Fallback for Prompt #4 — Implementation output

If the AI implements something that doesn't compile, leaves the TODO comment in place, or writes no tests, describe this reference implementation verbatim:

---

_What the implementation should produce:_

**`src/lib/overlap.ts`** — a pure function:

```ts
import type { Booking } from "@/lib/schemas";

export function hasOverlap(
  candidates: Booking[],
  newCheckIn: string,
  newCheckOut: string,
  excludeId?: string,
): boolean {
  return candidates
    .filter((b) => b.id !== excludeId)
    .some((b) => newCheckIn < b.checkOut && newCheckOut > b.checkIn);
}
```

**`src/app/api/bookings/route.ts` POST handler** — replaces the `// TODO: validate room availability` comment:

```ts
const existing = listBookings({ roomId: body.roomId });
if (hasOverlap(existing, body.checkIn, body.checkOut)) {
  return jsonError("Room is not available for the requested dates", 409);
}
```

**`src/app/api/bookings/[id]/route.ts` PATCH handler** — same, with self-exclusion:

```ts
const existing = listBookings({ roomId: updates.roomId ?? booking.roomId });
if (hasOverlap(existing, effectiveCheckIn, effectiveCheckOut, id)) {
  return jsonError("Room is not available for the requested dates", 409);
}
```

**`pnpm test` result:** All tests pass. The overlap helper tests cover the 5 cases listed in the plan.

---

### Fallback for Prompts #5 and #6 — Review output

If the AI's review is superficial or misses critical issues, read this reference:

---

_What a good review output looks like:_

**Correct:**

- Overlap condition uses strict inequalities — transition-day case is handled.
- POST and PATCH both validate — it's not possible to create a booking and then edit it into a conflict.
- The 409 response matches the reserved status code in the API contract.
- Tests cover the boundary cases.

**Could be tightened:**

- No database index on `check_in` and `check_out` columns — the overlap query does a full table scan. At 20,000 bookings this will be slow. Suggest: `CREATE INDEX IF NOT EXISTS idx_bookings_room_dates ON bookings(room_id, check_in, check_out)`.
- Error message is generic. A more helpful message would include the conflicting dates or booking ID so the client can surface it.
- No integration test against a running server — unit tests cover the helper but not the HTTP layer.
- The self-exclusion in the PATCH handler uses a ternary to fall back to the existing room ID — this is correct, but a comment would help future readers understand why.

---

## PR review spoilers

The pre-seeded PR `pr/add-booking-notes` contains three intentional issues. The AI should catch all three; if it misses any, ask the leading question listed.

1. **Null check (correctness).** `UpcomingBookings` accesses `bookings[0].checkIn` without checking that `bookings` is non-empty. Crashes for any pet with zero upcoming bookings. Catch line: `src/components/pets/upcoming-bookings.tsx`, the `next.checkIn` reference in the card header. Leading question: "What happens when a pet has no upcoming bookings?"
2. **Accessibility (a11y).** The icon-only delete `<button>` in `BookingRow` has no accessible name — no `aria-label`, no `sr-only` text. Screen readers announce "button" with no context. Catch line: same file, the `<Trash />` button. Leading question: "How would a screen-reader user know what that delete button does?"
3. **Performance.** `src/app/pets/[id]/page.tsx` calls `listBookings()` then filters by `petId` in JS. Should query SQLite for the pet's bookings directly. Workshop-scale impact is zero; the lesson is shape, not speed. Leading question: "Where is the filtering happening — and what would happen at 20,000 bookings?"

If the AI catches a fourth issue, that's a bonus — the three above are the planted ones.
