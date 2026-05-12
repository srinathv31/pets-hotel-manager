# W5.3 — Workshop docs: agenda, prompts, fallback, pocketbook, README

**Phase:** P5
**Depends on:** P4 complete
**Parallel-safe within phase:** yes (with W5.1, W5.2)

## Goal

Produce every piece of human-facing workshop documentation. After this item, an instructor (Sri) can run the 60-minute session straight from `docs/session-1-agenda.md`, every prompt is copy-pasteable from `docs/session-1-prompts.md`, the fallback document covers what to do when live AI goes sideways, the pocketbook fits on one printed page, and a participant cloning the repo from `README.md` can get to a working `pnpm dev` in under five minutes.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 11, 15, 16)
- The "docs/session-1-agenda.md content", "docs/session-1-prompts.md content", "pocketbook.md content", and "README.md content" sections of the build spec
- `AGENTS.md` (final form, after W5.1 lands)
- `.github/copilot-instructions.md` (after W5.1)
- `.github/prompts/*.prompt.md` (after W5.1)
- The "live feature: double-booking prevention" section of the build spec — this is the teaching vehicle

## Files this item creates / edits

- `docs/session-1-agenda.md` (create)
- `docs/session-1-prompts.md` (create)
- `docs/session-1-fallback.md` (create — full ownership including the PR-review spoilers section, sourced from [[work-item-W5.2]]'s rough-edge specs)
- `pocketbook.md` (create — root)
- `README.md` (edit — replace create-next-app boilerplate with the workshop README per spec)

## Implementation notes

### Spoilers section content (from W5.2's spec)

W5.3 owns the full `docs/session-1-fallback.md` file, including the PR-review spoilers. The three rough edges are specified in [[work-item-W5.2]]'s implementation notes — read that brief and transcribe the spec into a `## PR review spoilers` section verbatim, in this exact shape:

```markdown
## PR review spoilers

The pre-seeded PR `pr/add-booking-notes` contains three intentional issues. The AI should catch all three; if it misses any, ask the leading question listed.

1. **Null check (correctness).** `UpcomingBookings` accesses `bookings[0].checkIn` without checking that `bookings` is non-empty. Crashes for any pet with zero upcoming bookings. Catch line: `src/components/pets/upcoming-bookings.tsx`, the `next.checkIn` reference in the card header. Leading question: "What happens when a pet has no upcoming bookings?"
2. **Accessibility (a11y).** The icon-only delete `<button>` in `BookingRow` has no accessible name — no `aria-label`, no `sr-only` text. Screen readers announce "button" with no context. Catch line: same file, the `<Trash />` button. Leading question: "How would a screen-reader user know what that delete button does?"
3. **Performance.** `src/app/pets/[id]/page.tsx` calls `listBookings()` then filters by `petId` in JS. Should query SQLite for the pet's bookings directly. Workshop-scale impact is zero; the lesson is shape, not speed. Leading question: "Where is the filtering happening — and what would happen at 20,000 bookings?"

If the AI catches a fourth issue, that's a bonus — the three above are the planted ones.
```

If W5.2's specs change, update this section to match — they must stay in lockstep.

### Naming the brand

If W3.1 used "Paw & Parcel" (the suggested brand name), use it here too. If it used something else, mirror that. The README, pocketbook, and agenda all share a brand voice.

### `docs/session-1-agenda.md`

Format as a runbook with timestamped segments. The brief gave a 60-minute structure; reconstruct it as best you can from "docs/session-1-agenda.md content" — include the per-segment objective, exact prompts to run (cross-ref `session-1-prompts.md`), anticipated failure modes, and a time-budget warning per segment.

Suggested segment table (build out as full sections, not just rows):

| Time      | Segment                                           | Goal                                                 |
| --------- | ------------------------------------------------- | ---------------------------------------------------- |
| 0:00–0:05 | Welcome + setup verification                      | Everyone has the dashboard rendered                  |
| 0:05–0:10 | The bad one-shot prompt (anti-pattern)            | Show what happens when you skip planning             |
| 0:10–0:35 | Build the room-availability check live, plan-mode | Learn the loop: plan → revise → implement → review   |
| 0:35–0:45 | AI-assisted PR review                             | Run `/review-this-diff` against the pre-seeded PR    |
| 0:45–0:55 | Parallel agents — the second window               | Show one window finishing the UI work while you talk |
| 0:55–1:00 | Wrap, pocketbook handout, Q&A                     | Pocketbook + closing principles                      |

For each segment write:

- **Objective.** "By the end, devs will understand X."
- **Run.** "Open prompt #N from `docs/session-1-prompts.md`. Paste into Copilot in agent mode."
- **Watch for.** Anticipated AI failure modes and the leading question to use. Example: "If the plan misses the transition day, ask: 'what happens at checkout/check-in on the same date?'"
- **Time budget warning.** "If this segment runs past 0:35, cut the parallel demo to passive watch."

### `docs/session-1-prompts.md`

Numbered, in order, 5–7 canonical prompts max. For each:

- **Prompt #N — <name>** as the heading
- **Mode:** `ask` | `edit` | `agent` (Copilot's actual modes — do not invent terminology)
- **Prompt** in a fenced block, verbatim and copy-pasteable
- **Expected output**: 1–2 sentences on what good looks like
- **Followup if needed:** the revision prompt to deploy when the first output misses something

Categories from the brief:

1. **The bad one-shot prompt (anti-pattern demo).** Something like: `"Add room availability validation to the bookings API."` Mode: agent. Expected output: the AI just dives in and writes code without a plan, often missing the transition-day case. Followup: contrast with prompt #2.

2. **The plan-mode prompt for the feature.** Something like:

   ```
   I want to add room-availability validation to the bookings API. Before
   you write code, propose a plan: which files you'll touch, the algorithm
   for detecting overlap (be explicit about transition days), how editing
   an existing booking is handled, and what tests you'll add. End with
   "Approve to implement, or tell me what to change."
   ```

   Mode: agent. Expected: a concrete plan calling out files, algorithm, edit-self exclusion, and at least 4 test cases.

3. **The revision prompt.** Used if the plan misses transition days: `"You missed the transition day case — if booking A's checkOut equals booking B's checkIn, that should NOT be a conflict (industry standard turnover). Revise the plan."` Mode: agent.

4. **The implementation prompt.** `"Looks good. Implement the plan. After implementation, run pnpm test and report results."` Mode: agent.

5. **The self-review prompt.** Use the prompt file: `"/review-this-diff"`. Mode: agent. Expected: the AI lists what's correct and what could be tightened.

6. **The PR review prompt.** Same `/review-this-diff` command, but participants run it on the pre-seeded `pr/add-booking-notes` PR open in their fork/UI. Expected: AI catches the three rough edges from `docs/session-1-fallback.md`. If it misses one, instructor uses the leading question listed in the fallback doc.

7. **The parallel-agent prompt.** For the second window doing the disabled-dates UI work:

   ```
   In the booking form's date pickers (src/components/bookings/booking-form.tsx),
   disable any date that is fully unavailable for the selected room based on
   the existing bookings. Plan first: what API call do you need, how do you
   compute "fully unavailable", and how do you re-compute when the room
   selection changes. Wait for approval.
   ```

   Mode: agent. Expected: a plan that calls the bookings API filtered by roomId, computes the set of unavailable date strings, and feeds them to the DatePicker's `disabled` prop.

### `docs/session-1-fallback.md`

Two parts:

1. **Rehearsed AI outputs.** For prompts #2 (plan), #4 (implementation), and #5/6 (review), paste a "known-good" version of the output that the instructor can read off if the live AI returns something messy. Tell the instructor explicitly: "If the AI's output is unusable, say 'let me show you what good looks like' and paste the version below — do not pretend it came from the AI."

2. **PR review spoilers (filled by W5.2)** — leave the placeholder block per the coordination note above.

### `pocketbook.md`

Single page, dense, designed to print. Sections:

1. **The Core Loop.** ASCII diagram:

   ```
       ┌──────┐    ┌────────┐    ┌──────────┐    ┌────────┐
       │ Plan │ -> │ Revise │ -> │ Implement│ -> │ Review │
       └──────┘    └────────┘    └──────────┘    └────────┘
                          ^                            │
                          └────────────────────────────┘
   ```

   (Or a Mermaid diagram if you prefer; ASCII is safer for printing.)

2. **The 5 Prompts.** The five most-used prompts from `session-1-prompts.md`, copy-pasteable. Compress to fit.

3. **Principles.** Short list:
   - Always ask for a plan first.
   - Revise the plan before implementing.
   - Never trust the first plan — name the edge cases out loud.
   - Review your own diff before opening the PR.
   - Use a second window for parallel work.

4. **Parallel recipe.** Three lines on coordinating two windows on one branch.

5. **Pointers.** `AGENTS.md` for project context. `.github/prompts/` for skills. Workshop recording link (placeholder).

**Hard constraint:** if it doesn't fit on one printed US Letter page at 11pt, cut content. The pocketbook is dense by design.

### `README.md`

Full replacement (the existing README is the create-next-app boilerplate). Include:

1. One-paragraph project description (what Paw & Parcel is, what the workshop is).
2. **Prerequisites:** Node 20+, pnpm 9+, git.
3. **Setup:**
   ```bash
   git clone <repo>
   cd pets-hotel-manager
   pnpm install
   pnpm seed
   pnpm dev
   # open http://localhost:3000
   ```
4. **Verify checklist** — three lines participants check before the call:
   - Dashboard at `/` shows at least one "Today's arrivals" row
   - `/pets` shows a grid of pet cards (photos may take a few seconds on first load)
   - `/bookings` shows 20 rows
5. **Troubleshooting** — common install issues:
   - better-sqlite3 build failure → install Xcode CLI tools or VS Build Tools
   - Photos don't load → check network; placeholders are expected if offline
   - Port 3000 in use → `PORT=3001 pnpm dev`
6. **Pre-session homework** (verbatim list per the brief).
7. **During the workshop** — pointer to `pocketbook.md`.

## Acceptance criteria

- [x] `docs/session-1-agenda.md` exists; has six segment sections matching the table; each segment has Objective / Run / Watch for / Time-budget warning subsections
- [x] `docs/session-1-prompts.md` exists; has 5–7 numbered prompt sections each with Mode / Prompt (fenced) / Expected output / Followup
- [x] `docs/session-1-fallback.md` exists; has rehearsed outputs for at least three prompts; has a fully-written `## PR review spoilers` section enumerating all three rough edges from W5.2
- [x] `pocketbook.md` exists at repo root; sections present per the brief; total length ≤ 100 lines
- [x] `README.md` no longer contains "create-next-app" copy; contains pnpm-only commands; contains the verify checklist and pre-session homework
- [x] No file in this item references `npm install` or `npm run` (per rule 15)
- [x] All five new/edited files render cleanly in a Markdown viewer (no broken fences, no orphan links)
- [x] `pnpm format` produces no diff after running

## Out of scope

- Do **not** record or embed the workshop video — placeholder link only
- Do **not** write a slide deck — the agenda IS the slide deck for an instructor-led workshop
- Do **not** include implementation code in the docs (snippets are illustrative; participants build them live)
- Do **not** modify `AGENTS.md` or `.github/copilot-instructions.md` — those are W5.1's surfaces
- Do **not** modify any code under `src/` — this item is documentation only
- Do **not** create or push the `pr/add-booking-notes` branch — that's W5.2's surface
