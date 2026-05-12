# W6.1 — Final smoke test (Playwright walkthrough)

**Phase:** P6
**Depends on:** P5 complete
**Parallel-safe within phase:** sole item

## Goal

Drive the running app through Playwright MCP, click every page, exercise the create / edit / delete flows, and fix any defects discovered. After this item, the repo is ready for participants to clone and the instructor to demo.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rule 11 — polished UI is mandatory)
- All P4 work-items' acceptance criteria (the runtime checks marked with "Runtime check via Playwright MCP")
- All P5 work-items (verify the docs match the actual UI behavior)
- `README.md` (the verify checklist — re-run the participant's first 60 seconds)

## Files this item creates / edits

- Whatever defect fixes are required. Most likely candidates:
  - Empty-state copy that renders awkwardly when data is sparse
  - Form validation messages that don't surface
  - Missing `next/image` remote pattern (W4.3) for an image domain not anticipated
  - Toast that doesn't dismiss
  - Theme toggle that flickers on first paint

If no defects are found, the only "edit" is a one-line confirmation appended to `docs/redesign/work-phases.md` under the W6.1 checklist line — but expect to find at least one or two issues; greenfield never lands clean on the first walkthrough.

## Implementation notes

### Setup

```bash
rm -rf data && pnpm seed && pnpm dev
```

Run `pnpm dev` in the background. Wait for "Ready" output. Then drive through Playwright MCP:

### Walkthrough script

For each step, take a screenshot or capture the page snapshot to confirm the expected content:

1. **`/`** — verify dashboard renders. Check Arrivals, Departures, Occupancy cards. At least one row in each list. Recent bookings table shows 5 rows.

2. **Theme toggle** — click it. Confirm class flips between light/dark. Reload — preference persists.

3. **`/bookings`** — verify table shows 20 rows.
   - Filter by status `cancelled` — confirm row count drops to ~2.
   - Filter by room (any) — confirm row count changes.
   - Filter by date range — confirm.
   - Click "New booking" — Dialog opens. Fill the form. Submit. Toast appears. New row visible after refresh.
   - **Try to create a booking with the same room and overlapping dates as an existing one** — it should succeed (no overlap check yet). If the API rejects with 409, that's a planning failure — flag immediately.
   - Click row's actions menu → Edit → goes to detail page.

4. **`/bookings/[id]`** — detail loads. Edit the notes. Save. Toast. Reload — change persisted.
   - Click Delete → AlertDialog confirms → Delete → redirected to `/bookings` minus that row.

5. **`/pets`** — grid of 30 cards renders. Photos populate within 5s on first load.
   - Reload — photos appear instantly (cached).
   - **Disconnect network and reload** (or block fetches in DevTools) — page still renders, missing photos show initials placeholders.

6. **`/pets/[id]`** — open any pet card. Photo, owner contact, booking history all render.
   - Open a pet with no bookings — empty-state copy renders, no crash.

7. **`/rooms`** — 8 cards render in tier order (villa, suites, kennels). Some show "Currently hosting", some show "Available".

8. **API smoke** — `curl` each route from `docs/redesign/contracts.md` C4. Verify status codes and shapes match.

9. **`grep -n "// TODO: validate room availability" src/app/api/bookings -r`** — must return ≥ 2 hits. If zero, P5 was implemented prematurely; flag.

10. **PR branch sanity** — `git branch --list 'pr/*'` shows `pr/add-booking-notes`. `git log pr/add-booking-notes --oneline -1` shows the rough-edges commit. Working tree is on `main`.

11. **Docs sanity** — `pocketbook.md` fits the page constraint (≤ 100 lines). README has no `npm` references (`grep -n 'npm ' README.md` empty). `docs/session-1-fallback.md` has the PR review spoilers section _filled in_ (not the placeholder).

### Defect handling

For each defect discovered:

1. Stop. Note the defect with file path and exact symptom.
2. Identify which work-item _should_ have caught it (W4.x for UI, W2.x for API, etc.).
3. Make the smallest possible fix. **Do not rewrite components — patch them.**
4. Re-run the relevant Playwright step.
5. Move on.

If a defect is large enough to warrant re-opening a prior work-item (e.g. wrong contract shape between P2 and P4), stop and flag the user — do not silently overhaul.

## Acceptance criteria

- [x] Every Playwright step in the walkthrough completes without uncaught error
- [x] All eleven numbered checks pass (or have been resolved with a fix)
- [x] `pnpm typecheck` and `pnpm lint` pass on `main`
- [x] `git status` is clean on `main` (or contains only intentional defect-fix changes)
- [x] `git branch --list 'pr/*'` shows the prepared PR branch
- [x] `pnpm dev` starts in under 5s on a warm cache; first dashboard paint is under 2s
- [x] No console errors or warnings on any of the four routes (Next/React warnings are OK only if they originate in `node_modules`)

## Out of scope

- Do **not** add new features — only fix defects discovered during the walkthrough
- Do **not** open or push the PR — Sri does that
- Do **not** add Playwright as a project dependency or commit a test suite — this item uses Playwright MCP for manual verification only
- Do **not** address the "missing" overlap check — that's the live workshop's reveal
