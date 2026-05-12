# Session 1 — Canonical Prompts

These are the 7 prompts for the live session, in order. Each is copy-pasteable. Cross-reference: the agenda in [`docs/session-1-agenda.md`](./session-1-agenda.md) tells you when to use each one and what to watch for.

Mode terminology matches GitHub Copilot:

- **ask** — conversational, no file edits
- **edit** — edits one or more open files directly
- **agent** — full agentic loop: reads the repo, proposes changes, runs commands

---

## Prompt #1 — The bad one-shot prompt (anti-pattern demo)

**Mode:** agent

**Prompt**

```
Add room availability validation to the bookings API.
```

**Expected output:** The AI dives straight into code without proposing a plan, a set of test cases, or any clarifying questions. It commonly misses the transition-day rule (checkout and check-in on the same date is not a conflict), the self-exclusion case (editing a booking shouldn't conflict with itself), and writes no tests.

**Followup if needed:** No followup — this is a demo of what not to do. Undo all changes (`git checkout .`) before running Prompt #2. The contrast is the lesson.

---

## Prompt #2 — Plan-mode prompt for the feature

**Mode:** agent

**Prompt**

```
I want to add room-availability validation to the bookings API. Before
you write code, propose a plan: which files you'll touch, the algorithm
for detecting overlap (be explicit about transition days — if booking A's
checkOut equals booking B's checkIn that is NOT a conflict, industry
standard turnover), how editing an existing booking is handled so it
doesn't conflict with itself, and what tests you'll add. List at least
4 test cases. End with "Approve to implement, or tell me what to change."
```

**Expected output:** A concrete plan that names: `src/lib/overlap.ts` (or similar helper), the two API routes to update (`src/app/api/bookings/route.ts` POST handler and `src/app/api/bookings/[id]/route.ts` PATCH handler), an explicit algorithm stating the overlap condition (`checkIn < existingCheckOut && checkOut > existingCheckIn`, or equivalent), the transition-day note, a self-exclusion clause (exclude the booking being edited from the conflict check), and at least 4 test cases (no overlap, full overlap, partial overlap, transition-day boundary). Ends with the approval prompt.

**Followup if needed:** If the plan omits the transition-day case, deploy Prompt #3. If it omits self-exclusion, ask: "If I'm editing booking #42's dates, should it conflict with its own current room slot?"

---

## Prompt #3 — Revision prompt (transition day correction)

**Mode:** agent

**Prompt**

```
You missed the transition day case — if booking A's checkOut equals
booking B's checkIn, that should NOT be a conflict (industry standard
turnover). Revise the plan to make this explicit in the algorithm and
add a test case that asserts a same-day checkout/check-in passes
validation.
```

**Expected output:** The revised plan updates the overlap condition to use strict inequalities (`checkIn < existingCheckOut && checkOut > existingCheckIn`) and adds a test case such as "booking A checkOut = 2024-06-15, booking B checkIn = 2024-06-15 — should not conflict." Still ends with the approval prompt.

**Followup if needed:** If the algorithm is still wrong after revision, paste the overlap condition explicitly: "The correct condition is: newCheckIn < existingCheckOut AND newCheckOut > existingCheckIn. Can you confirm your plan uses this?"

---

## Prompt #4 — Implementation prompt

**Mode:** agent

**Prompt**

```
Looks good. Implement the plan. After implementation, run pnpm test and
report the results. If any test fails, fix it before reporting.
```

**Expected output:** The AI creates the overlap helper, updates the two route handlers (inserting the check after the Zod parse, replacing the `// TODO: validate room availability` comment), creates test files, and runs `pnpm test`. All tests should pass. The API now returns a 409 with `{ error: "Room is not available for the requested dates" }` when there is a conflict.

**Followup if needed:** If `pnpm test` fails, paste the error output back and say: "Fix the failing tests." If the AI leaves the `// TODO` comment in place, say: "Replace the TODO comment with the real implementation."

---

## Prompt #5 — Self-review of the implementation diff

**Mode:** agent

**Prompt**

```
/review-this-diff
```

This invokes the custom slash command at `.github/prompts/review-this-diff.prompt.md`, which asks the AI to review the current uncommitted diff against the base branch.

**Expected output:** The AI lists what is correct (overlap logic, self-exclusion, transition-day handling, test coverage, 409 response shape) and what could be tightened (e.g. missing index on `check_in`/`check_out` columns, error message could be more specific, no integration test against the running server). It does not rewrite code unprompted — it produces a review comment list.

**Followup if needed:** If the AI re-implements instead of reviewing: "I want a code review, not a rewrite. List issues only."

---

## Prompt #6 — PR review against the pre-seeded branch

**Mode:** agent

**Prompt**

```
/review-this-diff
```

Same slash command as Prompt #5, but run against the diff on the `pr/add-booking-notes` branch (the draft PR Sri has opened on GitHub). Switch to that branch or open the PR diff in your Copilot UI before running.

**Expected output:** The AI catches all three intentional rough edges in the PR. If it misses any, consult `docs/session-1-fallback.md` → **PR review spoilers** for the leading question per issue.

1. Null deref: `bookings[0].checkIn` crashes when `bookings` is empty.
2. A11y: icon-only delete button has no `aria-label`.
3. Performance: all bookings fetched in JS instead of queried by `petId` at the DB layer.

**Followup if needed:** Use the leading question from the fallback doc for any issue the AI misses. For the null check: "What happens when a pet has no upcoming bookings?" For a11y: "How would a screen-reader user know what that delete button does?" For performance: "Where is the filtering happening — and what would happen at 20,000 bookings?"

---

## Prompt #7 — Parallel-agent prompt (second window)

**Mode:** agent

**Prompt**

```
In the booking form's date pickers (src/components/bookings/booking-form.tsx),
disable any date that is fully unavailable for the selected room based on
the existing bookings. Plan first: what API call do you need, how do you
compute "fully unavailable", and how do you re-compute when the room
selection changes. Wait for approval before writing any code.
```

**Expected output:** A plan that calls `GET /api/bookings?roomId=<selectedRoomId>`, computes the set of date strings where the room is occupied (every calendar date between `checkIn` inclusive and `checkOut` exclusive for each booking), feeds those to the DatePicker's `disabled` prop (or equivalent), and re-runs the fetch whenever the room selection changes (via a `useEffect` or equivalent). Ends waiting for approval.

**Followup if needed:** If the plan fetches all bookings without a `roomId` filter: "How does it know which room's bookings to check? Can it filter by the selected room?" If it doesn't explain how "fully unavailable" is computed: "Walk me through how you'd produce the set of disabled dates from the bookings array."
