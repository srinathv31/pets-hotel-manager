# Session 1 — Agentic Coding with GitHub Copilot: 60-Minute Runbook

**Workshop:** Paw & Parcel — AI-Assisted Feature Development
**Format:** Instructor-led live session, 60 minutes
**Prerequisites:** All participants have completed the [pre-session homework](#pre-session-homework) and can reach `http://localhost:3000` showing "Today's arrivals."

Cross-reference: every prompt numbered below is in [`docs/session-1-prompts.md`](./session-1-prompts.md). If the live AI returns something unusable, consult [`docs/session-1-fallback.md`](./session-1-fallback.md) for the pre-rehearsed output.

---

## Segment overview

| Time      | Segment                                | Goal                                               |
| --------- | -------------------------------------- | -------------------------------------------------- |
| 0:00–0:05 | Welcome + setup verification           | Everyone has the dashboard rendered                |
| 0:05–0:10 | The bad one-shot prompt (anti-pattern) | Show what happens when you skip planning           |
| 0:10–0:35 | Build the room-availability check live | Learn the loop: plan → revise → implement → review |
| 0:35–0:45 | AI-assisted PR review                  | Run `/review-this-diff` against the pre-seeded PR  |
| 0:45–0:55 | Parallel agents — the second window    | One window finishes UI while you talk              |
| 0:55–1:00 | Wrap, pocketbook handout, Q&A          | Pocketbook + closing principles                    |

---

## 0:00–0:05 — Welcome + setup verification

### Objective

By the end of this segment, every participant has `http://localhost:3000` open and can see at least one row in "Today's arrivals." This is the non-negotiable baseline — the rest of the session is broken if someone's local server isn't running.

### Run

No prompt. Ask participants to share their screen or confirm in chat:

> "Dashboard is running — I see today's arrivals."

Work through setup issues 1:1 in the breakout. Refer stragglers to the troubleshooting section of `README.md`.

### Watch for

- **Port conflict:** participant sees "EADDRINUSE" — tell them `PORT=3001 pnpm dev`.
- **Empty dashboard:** the seed didn't run — `pnpm seed` then refresh.
- **better-sqlite3 crash on Mac:** Xcode CLI tools missing — `xcode-select --install` then `pnpm install` again.

### Time budget warning

If this segment runs past 0:06, start the anti-pattern demo anyway and have a helper resolve setup issues off to the side. The group can't wait.

---

## 0:05–0:10 — The bad one-shot prompt (anti-pattern)

### Objective

By the end of this segment, developers will understand why vague, scope-free prompts produce garbage output — even from a capable model. This segment is deliberately cringe-worthy; the contrast with Prompt #2 is the lesson.

### Run

Open Prompt #1 from `docs/session-1-prompts.md`. Paste it into Copilot in **agent** mode.

> **Prompt #1:** `"Add room availability validation to the bookings API."`

Let the AI run for 30–60 seconds. Don't intervene.

### Watch for

- **The AI dives straight into code** without proposing a plan. This is the expected (bad) behavior. Say: "Notice — it didn't ask us anything. It just started writing."
- **Common failure modes it may introduce:** ignoring the transition day (checkout/check-in on the same date), no handling of the self-exclusion case (editing an existing booking), no tests.
- **If the AI actually produces a good plan first:** That's interesting! Tell participants: "We got lucky — or the model is particularly strong today. We're going to deliberately ask for a plan in the next prompt to see how this compares." Then undo all changes (Copilot's undo / `git checkout .`) before continuing.

### Time budget warning

If this segment runs past 0:10, skip narration and move immediately to Prompt #2. The contrast is only useful if participants just watched the bad version.

---

## 0:10–0:35 — Build the room-availability check live (plan mode)

### Objective

By the end of this segment, developers will understand the full loop — plan, revise plan, implement, review — and will have seen how explicitly naming edge cases up front changes the quality of the code the AI writes.

This is the core teaching segment. The feature being built is the overlap check that belongs at the `// TODO: validate room availability` comments in `src/app/api/bookings/route.ts` and `src/app/api/bookings/[id]/route.ts`.

### Run

**Step 1 — Plan prompt (0:10–0:15).**
Undo all changes from Prompt #1 (`git checkout .`). Open Prompt #2 from `docs/session-1-prompts.md` and paste it in agent mode.

> **Prompt #2** (abridged): Ask the AI to propose a plan — which files it'll touch, the algorithm for detecting overlap including transition days, how editing an existing booking is handled, and what tests it'll add — before writing any code. Tell it to end with "Approve to implement, or tell me what to change."

Wait for the plan. Do not approve yet.

**Step 2 — Spot the gap; deploy the revision prompt (0:15–0:18 if needed).**
Read the plan aloud. Ask participants: "What edge case is missing?" If the plan omits the transition-day rule, deploy Prompt #3:

> **Prompt #3:** `"You missed the transition day case — if booking A's checkOut equals booking B's checkIn, that should NOT be a conflict (industry standard turnover). Revise the plan."`

If the plan already names the transition day correctly, skip Prompt #3 and tell participants: "Good — the model got it. When it does, approve and move on. When it doesn't, this is how you correct it."

**Step 3 — Implementation (0:18–0:27).**
Deploy Prompt #4:

> **Prompt #4:** `"Looks good. Implement the plan. After implementation, run pnpm test and report results."`

Let the AI run. Expected outputs: a helper in `src/lib/overlap.ts` (or similar), updated POST and PATCH handlers in the bookings API, and test files.

**Step 4 — Self-review (0:27–0:35).**
Open Prompt #5:

> **Prompt #5:** `/review-this-diff` (the custom prompt at `.github/prompts/review-this-diff.prompt.md`)

Paste in agent mode. Walk through what the AI surfaces.

### Watch for

- **Plan misses the transition day.** Ask: "What happens at checkout/check-in on the same date? Is that a conflict or not?" Use Prompt #3.
- **Plan misses self-exclusion** (an existing booking being edited shouldn't conflict with itself). Ask: "If I'm editing booking #42's dates, should it conflict with its own current room slot?"
- **Implementation adds a `// TODO` instead of the real code.** Click the AI's output and say "implement the check, don't leave a TODO" — be explicit.
- **Tests don't cover the transition day.** Ask: "Can you add a test where checkOut === next booking's checkIn, and assert it passes?"
- **`pnpm test` fails after implementation.** Have the AI read the error and fix it; this is a normal recovery and worth narrating.
- **If the AI's self-review misses a real issue:** surface it yourself, then use it as a teachable moment — "This is why you still need to read."

### Time budget warning

If Plan + Revision runs past 0:22, skip reading the full plan aloud — just say "plan looks good" and move to implementation. If implementation runs past 0:30, cut the self-review short and move to the PR review segment. The PR review is the second highlight; don't sacrifice it.

---

## 0:35–0:45 — AI-assisted PR review

### Objective

By the end of this segment, developers will have run an AI-driven PR review against a realistic piece of code with intentional defects, and will understand how to use leading questions when the AI misses something.

### Run

Have all participants switch to the `pr/add-booking-notes` branch in their Copilot UI or open the draft GitHub PR that Sri has pre-opened. Deploy Prompt #6:

> **Prompt #6:** `/review-this-diff` run against the diff on `pr/add-booking-notes`

Give the AI 60 seconds to analyze. Read the output aloud.

The PR contains three intentional rough edges. Consult `docs/session-1-fallback.md` → **PR review spoilers** for the full detail. In brief:

1. **Null check (correctness).** `UpcomingBookings` reads `bookings[0].checkIn` without a guard. Crashes for a pet with zero upcoming bookings.
2. **Accessibility.** Icon-only delete button with no `aria-label`.
3. **Performance.** All bookings fetched and filtered in JS rather than at the DB layer.

For each rough edge the AI misses, use the leading question from the fallback doc.

### Watch for

- **AI catches all three.** Great — ask "how would you fix the null check?" and let a participant answer.
- **AI misses the a11y issue (most common).** Ask: "How would a screen-reader user know what that delete button does?"
- **AI misses the performance issue.** Ask: "Where is the filtering happening — and what would happen at 20,000 bookings?"
- **AI catches a fourth issue.** That's a bonus — affirm it: "Good catch — that's not one we planted."

### Time budget warning

If this segment runs past 0:47, cut the discussion of fixes. Name the issue, show the leading question, move on. The parallel agents demo is the last high-energy segment.

---

## 0:45–0:55 — Parallel agents — the second window

### Objective

By the end of this segment, developers will understand how to coordinate two Copilot windows on the same codebase: one doing structured work while the other handles a separate UI task, without stepping on each other.

### Run

Open a **second** Copilot chat window in the same repo (a second VS Code window, or a second Copilot pane if supported). In the second window, deploy Prompt #7:

> **Prompt #7** (abridged): In the booking form's date pickers, disable any date that is fully unavailable for the selected room. Plan first: what API call is needed, how to compute "fully unavailable", how to re-compute when room selection changes. Wait for approval.

Do not approve in the second window yet. Switch back to the first window and narrate: "While I'm reviewing that plan in a moment, the first window can keep going — this is one window per concern."

Switch back to second window. Read the plan. Ask participants: "What's the API call it needs to make?" Expected: `GET /api/bookings?roomId=<id>`.

If the plan looks correct, tell participants: "In a real session, you'd approve this and let it run while you talk to the room. We're not going to fully implement it today — but you've seen the handoff."

### Watch for

- **The second window edits files the first window already changed.** This is a real collision risk. Tell participants: "This is why you coordinate — each window should own a non-overlapping slice."
- **The plan calls `fetch('/api/bookings')` without a `roomId` filter.** Ask: "How does it know which room's bookings to check?"
- **The plan doesn't explain how it computes 'fully unavailable.'** Ask: "What does 'unavailable' mean exactly — one booking, or all slots full?"

### Time budget warning

If this segment runs past 0:55, skip the Q&A on the plan and move straight to wrap.

---

## 0:55–1:00 — Wrap, pocketbook handout, Q&A

### Objective

By the end of this segment, participants leave with the pocketbook in hand and three principles they can recite.

### Run

Hand out (or share the link to) `pocketbook.md`. Read the five principles aloud:

1. Always ask for a plan first.
2. Revise the plan before implementing.
3. Never trust the first plan — name the edge cases out loud.
4. Review your own diff before opening the PR.
5. Use a second window for parallel work.

Ask: "Which of these would have changed something you did in the last sprint?"

Open Q&A for the remaining time.

### Watch for

Nothing to go wrong here. Keep answers short — resist the urge to re-teach a prior segment. If a question deserves a deep dive, offer to cover it async.

### Time budget warning

This segment has no time budget warning. If you're 3 minutes over, cut Q&A, not the principles.

---

## Pre-session homework

Ask participants to complete these before the session:

1. Clone the repo and run `pnpm install && pnpm seed && pnpm dev`.
2. Confirm the dashboard at `http://localhost:3000` shows "Today's arrivals."
3. Confirm `/bookings` shows 20 rows.
4. Confirm `/pets` shows a grid of pet cards.
5. Install GitHub Copilot in VS Code and confirm agent mode is available (Chat → pencil icon → "Agent").
6. Read the one-page `pocketbook.md` from the repo root.
