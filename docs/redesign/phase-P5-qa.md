# Phase P5 — QA pass 1

**Counts:** 0 critical · 0 major · 2 minor (2 total).
**Recommendation:** ready to advance to P6.

P5 ships the workshop assets — AI instruction layer (W5.1), pre-seeded PR branch with three intentional rough edges (W5.2), and the human-facing workshop documentation (W5.3). All three work-items deliver against their acceptance criteria; the two minor findings below are cosmetic/judgement calls that the orchestrator can advance past or address opportunistically.

---

## Static-check summary

| Check                                              | Result | Notes                                                                                                                                                                                                        |
| -------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm exec tsc --noEmit` (main)                    | PASS   | Clean.                                                                                                                                                                                                       |
| `pnpm build` (main)                                | PASS   | All 16 routes compile; no warnings about workshop files.                                                                                                                                                     |
| `pnpm exec tsc --noEmit` (pr/add-booking-notes)    | PASS   | Three rough edges are runtime/a11y/perf — not type errors. Matches W5.2 spec.                                                                                                                                |
| `pnpm exec prettier --check` on P5 files           | PASS   | All 9 P5-authored files use Prettier code style (AGENTS.md, README.md, copilot-instructions.md, both prompts, three workshop docs, pocketbook).                                                              |
| `pnpm lint` (informational only — skill says skip) | n/a    | Lint already fails on `main` (pre-existing: `react-hooks/set-state-in-effect` errors in shadcn primitives `src/components/ui/carousel.tsx`, `src/hooks/use-mobile.ts`). NOT a P5 regression. See note below. |

**Note on the harness-flagged "metadata" warning.** The reported `page.tsx Line 14:14: The Next.js "metadata" export should be type of "Metadata" from "next"` resolves to `src/app/pets/page.tsx:14`, where `export const metadata = { ... }` is declared without the `Metadata` type annotation. `git log` shows that file was last modified in commit `ba90847 implement phase 4` — this is a P4 artefact, not introduced by any P5 work-item. Out of scope for this pass.

---

## Runtime probe summary (Playwright MCP)

| Surface                                        | Branch               | Probe                                                                                                        | Result                                                                                 |
| ---------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `/` dashboard                                  | main                 | Renders, title is "Paw & Parcel — Pet Hotel Manager"                                                         | PASS — brand consistent with AGENTS.md and README.md.                                  |
| `/pets/pet-001` (no upcoming bookings)         | main                 | Does NOT contain "Upcoming stays"                                                                            | PASS — W5.2 changes are correctly isolated to the PR branch; `main` is clean.          |
| `/pets/pet-001` (no upcoming bookings)         | pr/add-booking-notes | Crashes with `TypeError: Cannot read properties of undefined (reading 'checkIn')` at `UpcomingBookings`      | PASS — exact rough-edge #1 (null deref) is reproducible. 500 returned.                 |
| `/pets/pet-002` (1 upcoming booking)           | pr/add-booking-notes | Renders "Upcoming stays" card, icon-only `<button>` with `aria-label: null`, no `title`, no `.sr-only` child | PASS — rough-edge #2 (a11y miss) confirmed at runtime.                                 |
| Source: `src/app/pets/[id]/page.tsx` on branch | pr/add-booking-notes | `listBookings()` call with JS-side `.filter(b => b.petId === pet.id && ...)`                                 | PASS — rough-edge #3 (perf / client-side filter) confirmed in source.                  |
| `git branch --list 'pr/*'`                     | n/a                  | Returns `pr/add-booking-notes`                                                                               | PASS — branch exists. HEAD: `4cee8bd Add upcoming bookings section to pet profile`.    |
| `git diff main..pr/add-booking-notes --stat`   | n/a                  | Only `src/app/pets/[id]/page.tsx` and `src/components/pets/upcoming-bookings.tsx` differ                     | PASS — no spill onto unrelated files; `main` does not contain `upcoming-bookings.tsx`. |

---

## Integration-seam probes

P5 produces no new typed contract surfaces — it is documentation, AI-context, and a fixture branch. Contracts C1–C8 are owned by P1–P3 and remain unaffected. The relevant seam to verify is the **W5.2 ↔ W5.3 lockstep contract** (the spoilers section must match the rough-edge specs verbatim):

| Lockstep item                               | Source (W5.2 spec)                                                                                                                         | Destination (`docs/session-1-fallback.md` § "PR review spoilers") | Match |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- | ----- |
| #1 Null check catch line / leading question | `src/components/pets/upcoming-bookings.tsx`, `next.checkIn` / "What happens when a pet has no upcoming bookings?"                          | Same file, same identifier, same question                         | EXACT |
| #2 A11y catch line / leading question       | `<Trash />` button in `BookingRow` / "How would a screen-reader user know what that delete button does?"                                   | Same target, same question                                        | EXACT |
| #3 Perf catch line / leading question       | `src/app/pets/[id]/page.tsx` `listBookings()` + JS filter / "Where is the filtering happening — and what would happen at 20,000 bookings?" | Same target, same question                                        | EXACT |

Lockstep verified — the three rough edges in the branch source line up with the spoilers in the docs.

---

## Acceptance-criterion coverage

**W5.1 — AI instructions:**

- nextjs-agent-rules block preserved verbatim at lines 1–7 of `AGENTS.md` (markers intact) — PASS
- All 8 required `##` sections present (Project overview, Tech stack, How to run, Project structure, Coding conventions, Database conventions, Testing conventions, Working with AI on this codebase) — PASS
- Plan-mode directive `"Present a plan. Wait for approval. Then implement."` literally present — PASS
- `.github/copilot-instructions.md` exists, 142 words (≤200), references `AGENTS.md`, contains plan-mode directive — PASS
- Both prompt files have `mode: agent` frontmatter — PASS
- `CLAUDE.md` unchanged (single line `@AGENTS.md`) — PASS

**W5.2 — Pre-seeded PR branch:**

- Branch `pr/add-booking-notes` exists locally — PASS
- `src/components/pets/upcoming-bookings.tsx` exists on branch with null-deref at `next.checkIn` — PASS
- Icon button in `BookingRow` has no `aria-label` — PASS (verified at runtime via DOM probe)
- `src/app/pets/[id]/page.tsx` on branch uses `listBookings()` + JS filter — PASS
- `pnpm typecheck` passes on branch — PASS
- `pnpm lint` on branch — inherited failures from main (pre-existing P0/P3 shadcn-primitive lint errors); branch adds zero new lint errors. Note: the literal W5.2 acceptance criterion "`pnpm lint` pass on the branch" is not technically satisfied, but the failure is not caused by W5.2; the brief's intent was "the rough edges aren't lint errors," which IS satisfied. Documented for transparency, not flagged as a defect.
- Working tree restored to `main` — PASS (verified at session end)
- `main` contains no W5.2 edits — PASS (`/pets/pet-001` on main does not render "Upcoming stays")

**W5.3 — Workshop docs:**

- `docs/session-1-agenda.md` exists with 6 segment sections (`0:00–0:05` through `0:55–1:00`) — PASS
- Each segment has Objective / Run / Watch for / Time-budget warning subsections — PASS (spot-checked all six)
- `docs/session-1-prompts.md` has 7 numbered prompt sections (within 5–7 range) — PASS
- `docs/session-1-fallback.md` has 3 rehearsed-output sections (Prompts #2, #4, #5/#6) and a `## PR review spoilers` section — PASS
- `pocketbook.md` exists at repo root, 67 lines (≤100) — PASS
- `README.md` no longer contains "create-next-app" copy; contains verify checklist and pre-session homework — PASS
- All five new/edited files render cleanly in Markdown (no broken fences) — PASS

---

## Screenshots index

| File                                                                            | What it shows                                                                                                                |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `docs/redesign/phase-P5-qa-screenshots/dashboard-main.png`                      | Dashboard on main — confirms brand "Paw & Parcel".                                                                           |
| `docs/redesign/phase-P5-qa-screenshots/pet-detail-main-clean.png`               | `/pets/pet-001` on main — no "Upcoming stays" card, no W5.2 spill.                                                           |
| `docs/redesign/phase-P5-qa-screenshots/branch-pet-001-crash-empty-upcoming.png` | `/pets/pet-001` on `pr/add-booking-notes` — server error overlay (rough edge #1 reproduced).                                 |
| `docs/redesign/phase-P5-qa-screenshots/branch-pet-002-upcoming-renders.png`     | `/pets/pet-002` on `pr/add-booking-notes` — "Upcoming stays" card with unlabelled trash icon button (rough edge #2 visible). |

---

## Defects

### D1 — `npm install -g pnpm` reference in README workshop copy

**Severity:** minor · **Origin:** W5.3 · **Type:** spec-compliance
**Observed:** `README.md:10` reads `- **pnpm 9+** — install with `npm install -g pnpm`if missing;`pnpm --version` to verify`. The literal substring `npm install` appears in a file scoped by W5.3 acceptance criterion #6 ("No file in this item references `npm install` or `npm run`") and by rule 15 in `work-phases.md`.
**Expected:** Either rewrite to avoid the literal `npm install` token (e.g. "install pnpm via the [pnpm install guide](https://pnpm.io/installation) if missing") or carve out a deliberate exception in the rule. The rule's intent appears to be "don't tell participants to manage project deps with npm," not "ban the literal string when it's the official way to bootstrap pnpm itself" — but the acceptance criterion is written as a strict literal check.
**Fix hint:** Easiest path is to replace the offending line with a link to pnpm's install docs (or to mention `corepack enable` as the Node-bundled alternative). One-line edit; no other file references `npm install`/`npm run` outside legitimate `pnpm install` and `xcode-select --install` contexts.

### D2 — "Working with AI on this codebase" section is rendered prose, not a fenced code block as specified

**Severity:** minor · **Origin:** W5.1 · **Type:** spec-drift
**Observed:** The W5.1 brief shows the plan-mode directive content inside a triple-backtick fenced code block (so the AI sees it as a single literal block of guidance). The actual `AGENTS.md:74-87` renders the same text as prose — `## Working with AI on this codebase` heading, plain paragraphs, bullet list, closing paragraph. Every required word, including the load-bearing phrase `"Present a plan. Wait for approval. Then implement."`, is present and intact.
**Expected:** Per the brief, the block should be a fenced markdown code block beginning with `and ending with`, so the directive reads as a single quoted instruction.
**Fix hint:** Arguably the prose rendering is more readable in a markdown viewer; if the orchestrator agrees the spirit (AI-readable directive) is satisfied, this can be dismissed. If strict spec adherence is required, wrap lines 76–87 in triple-backticks. Not phase-blocking — the directive phrase passes acceptance check #3 either way.

---

## Coverage notes

- **Runtime acceptance criteria for W5.2** were verified via Playwright MCP against two seeded pets (one with zero upcoming bookings, one with one upcoming booking). Both rough edges that manifest at runtime (#1 null deref, #2 missing aria-label) were observed in the browser. Rough edge #3 (perf / client-side filter) was verified via source inspection on the branch, not at runtime — it's a code-shape issue with zero workshop-scale impact, as the spec intends.
- **W5.1 and W5.3 are documentation-only.** They have no runtime surface; verification was static (file existence, content match against spec, prettier format, line counts, structural section counts) plus a positive control via Playwright that `main` still renders all four pages cleanly and the brand string ("Paw & Parcel") matches across `AGENTS.md`, `README.md`, dashboard `<title>`, and pocketbook.
- **No new contract surfaces in P5.** Integration-seam probing reduces to the W5.2↔W5.3 spoilers-lockstep contract, which matches exactly.
- **Pre-existing lint errors on `main`** (`react-hooks/set-state-in-effect` in shadcn primitives) are outside this phase's scope and present on both branches identically — flagged here only because W5.2 acceptance literally says "`pnpm lint` pass on the branch," and the inherited failures technically prevent that. The branch adds zero new lint errors; the pre-existing ones should be tracked in P6 smoke testing if they matter.
