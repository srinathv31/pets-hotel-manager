---
name: phase-qa
description: Validate a completed redesign phase end-to-end and produce a structured defect list for the orchestrator. Operates in two modes — thorough (first pass, full battery) and verify (subsequent passes, targeted verification of prior defects + light smoke). Auto-detects mode by checking for existing pass files. Use when an AI agent is assigned a phase ID (e.g. P0, P2, P3) after every parallel work-item in that phase has been marked complete. This skill is read-only — it does not modify production code.
---

# Phase-qa workflow

This skill validates a completed phase end-to-end and produces a structured defect list. **This skill does not modify production code.** It reads, runs the app, observes, and reports.

The skill operates in two modes:

- **Thorough mode** — first QA pass on a phase. Full battery: static checks (typecheck + build), runtime checks of every acceptance criterion, integration seam probes for every contract, visual diff against the design source.
- **Verify mode** — second or later pass on a phase, after fixes have been applied. Targeted: verifies the specific defects from the prior pass at source and runtime, runs typecheck + build, takes a smoke screenshot of each major touched surface, watches for regressions on touched surfaces only.

Verify mode exists because re-running the full battery after a fix-pass is mostly redundant — contract surfaces haven't changed, architectural rules don't get re-violated by a fix, and most prior acceptance criteria don't need re-verification. The cost saving is ~50% per pass while preserving the most important guard: that previously-flagged defects actually got fixed and didn't regress nearby surfaces.

## 1. Pick up the phase and detect mode

- Read `docs/redesign/work-phases.md` and identify every work-item belonging to the assigned phase ID.
- Confirm every work-item in the phase is marked complete (`- [x]`) in the progress checklist. If any are still `- [ ]`, stop and tell the user — QA on a partial phase produces noise, not signal.
- **Detect mode by inspecting `docs/redesign/`:**
  - No `phase-<id>-qa.md` exists → **thorough mode** (this is pass 1)
  - `phase-<id>-qa.md` exists but no `phase-<id>-qa-pass<N>.md` files → **verify mode**, pass 2
  - One or more `phase-<id>-qa-pass<N>.md` files exist → **verify mode**, pass N+1 (where N is the highest existing pass number)
- Output filename: thorough → `phase-<id>-qa.md`; verify → `phase-<id>-qa-pass<N>.md`.

Decide mode before doing anything else — every step below branches on it.

## 2. Plan the QA pass

### Thorough mode plan

Read each work-item brief at `docs/redesign/work-item-<id>.md`. Extract:

- All runtime acceptance criteria
- The reference design source URL or file the brief points at — load it now so you can visually compare later
- Any explicit out-of-scope notes

Read `docs/redesign/contracts.md` and identify every contract produced or consumed within this phase. These are the integration seams.

Write a short plan listing static checks, runtime criteria grouped by work-item, integration seams to probe, and screens that need visual diff.

### Verify mode plan

Read the most recent prior pass file (`phase-<id>-qa.md` for pass 2, or the highest-numbered `phase-<id>-qa-pass<N>.md` for later passes). Build a verification list:

- Every defect not marked `fixed in fix-pass N` or `deferred-by-design` — these need verification
- The files each defect's fix likely touched, derived from the defect's `Likely originating work-item(s)` and `Notes` fields
- The major surfaces those files render — these get a smoke screenshot

**Skip:** full integration seam probing, full battery runtime acceptance criteria, exhaustive visual diff. The thorough pass already validated those; nothing in a normal fix-pass invalidates them. If a fix did break something at the contract or rule level, the smoke pass will surface it.

Write a short plan listing the defects to verify and the smoke screenshots to capture.

## 3. Static checks

Both modes run the same minimal check:

```bash
pnpm exec tsc --noEmit
pnpm build
```

**Do not run `pnpm lint`.** The work-item-executor already ran it at every work-item's completion. Re-running it here finds nothing new at integration time and adds cost without value.

Capture any failures verbatim — they go in the defect list. In verify mode, build/typecheck failures are critical defects (the fix-pass broke the integration).

## 4. Runtime / verification checks via Playwright MCP

Start the app (`pnpm dev` or the project's equivalent). Explicitly say `use playwright mcp` before the first browser action.

### Thorough mode

For every runtime acceptance criterion across every work-item in the phase:

1. Navigate to the relevant route
2. Drive the interaction the criterion describes
3. Screenshot to `docs/redesign/phase-<id>-qa-screenshots/<descriptive-filename>.png`
4. Verify rendered state matches what the criterion specifies
5. Record pass/fail per criterion, with the screenshot path as evidence

If Playwright MCP is unavailable, stop and report it as a blocker. Do not proxy runtime validation through code-shape checks — that defeats the purpose.

### Verify mode

For each defect in your verification list, do two probes:

1. **Source-level verification** — read the file referenced in the defect's `Reproduction` section. Does the change that should have been made actually exist? Compare against the defect's `Expected` section.
2. **Runtime verification** — drive Playwright MCP to the surface the defect manifested on. Take a screenshot. Check the specific symptom: for a CSS drift, probe `getComputedStyle`; for a behavior bug, drive the interaction; for a static-check fail, the static-check pass already covered it.

Record per-defect: `fixed` / `still broken` / `partially fixed`.

Screenshots go to `docs/redesign/phase-<id>-qa-pass<N>-screenshots/`.

## 5. Integration-seam probes (thorough mode only)

**Skipped in verify mode.**

For each contract in the phase, exercise the producer/consumer path end-to-end:

- Trigger the producer (load the page, fire the action, mount the component that produces the contract surface)
- Verify the consumer receives data in the shape `contracts.md` specifies
- Verify the consumer renders correctly with that data
- Probe edge cases: empty state, loading state, error state, large-data state

Bugs at this step are the highest-priority class of defect — they're the integration failures individual work-items couldn't see.

## 6. Visual diff vs design source

### Thorough mode

For every screen the phase touches, compare your Playwright screenshot side-by-side with the design source. Look for spacing, typography, color, missing interaction states, responsive behavior drift.

### Verify mode — smoke pass

For each major touched surface (derived from the verification list's file paths), take one full-page screenshot at the default viewport. Compare to the design source quickly — looking for obvious regressions, not detailed drift. Detailed drift was caught in the thorough pass.

If you spot a new defect during the smoke pass, flag it. **New defects discovered in verify mode are higher-priority than minor drift** — they indicate the fix-pass had side effects.

## 7. Output the defect list — tiered by severity

### Critical and major defect format (full detail)

For phase-blocking issues and spec mismatches — static-check failures, broken integration seams, runtime criteria that fail entirely, visual drift, partial criterion failures, missing interaction states:

```
## D<n> — <one-line summary>

**Severity:** critical | major
**Likely originating work-item(s):** Wx.y, Wx.z
**Type:** static-check | runtime-criterion | integration-seam | visual-drift
**Screenshot:** docs/redesign/phase-<id>-qa-screenshots/<filename>.png

### Observed
<full detail — concrete and specific>

### Expected
<full detail — what the brief, contract, or design source specifies>

### Reproduction
<step-by-step from a fresh app start>

### Notes
<anything load-bearing, fix recommendations, cross-work-item coordination needs>
```

### Minor defect format (one paragraph)

For cosmetic or edge-case issues the phase could ship without:

```
## D<n> — <one-line summary>

**Severity:** minor · **Origin:** Wx.y · **Type:** visual-drift
**Observed:** <one sentence>
**Expected:** <one sentence>
**Fix hint:** <one sentence, optional>
```

No separate sections, no screenshot unless the visual is the only viable way to describe it.

### Severity guidance

- **Critical** — phase doesn't work. Static-check failures, broken integration seams, runtime criteria that fail entirely. The phase cannot ship in this state.
- **Major** — phase works but doesn't match spec. Visual drift, partial criterion failures, missing interaction states. The phase functions but is wrong.
- **Minor** — cosmetic or edge-case. The phase could ship without this fix.

If everything is critical, nothing is. Reserve critical for actual blockers.

### Output file structure

**Thorough mode** → `docs/redesign/phase-<id>-qa.md`:

```
# Phase <id> — QA pass 1

**Counts:** N critical · N major · N minor (N total).
**Recommendation:** <ready to advance | needs fix-pass before advancing to P<next>>

[static-check summary table]
[runtime probe summary table]
[integration-seam probe summary table]
[screenshots index]
[defects ordered by severity, tiered detail per above]
```

**Verify mode** → `docs/redesign/phase-<id>-qa-pass<N>.md`:

```
# Phase <id> — QA pass <N>

**Counts:** <prior-defect-resolution counts> · <new-defect counts>
**Recommendation:** <ready to advance | needs fix-pass <N>>

## Fix-pass verification

| ID  | Origin pass | Source fix verified | Runtime verified | Status |
| --- | ----------- | ------------------- | ---------------- | ------ |
| D1  | pass 1      | <one-line>          | <one-line>       | FIXED |
| D2  | pass 1      | <one-line>          | <one-line>       | STILL BROKEN |
| ... |             |                     |                  |        |

## New defects (if any)

[same tiered format as thorough mode]

## Smoke pass screenshots

[index of screenshots, one per touched surface]
```

Verify mode skips the static-check summary table, full runtime probe table, and integration-seam table — those are inherited from the thorough pass.

If there are zero defects in either mode, write that explicitly at the top: `**No defects found. Phase Px is ready to advance.**`

## 8. Hand off

Return to the orchestrator:

- Phase ID
- Mode used (thorough / verify pass N)
- Defect count by severity, separating prior-defect verification from new defects in verify mode
- Path to the report file
- One-sentence summary: `Phase Px ready to advance` or `N defects need fixing — see <path>`
- Coverage notes if any acceptance criteria couldn't be Playwright-validated

If your defect list is empty, say so explicitly — the orchestrator needs that signal to decide whether to advance or run another iteration.

## What this skill does not cover

- Fixing defects — that's `work-item-executor` running on a defect-derived inline brief, kicked off by the orchestrator.
- Re-planning the phase — if QA reveals the original plan was wrong, that's `plan-work-item` in a scoped re-plan, kicked off by the user.
- Cross-phase regression testing — `phase-qa` validates only the phase it's invoked on. Cross-phase regression is a separate invocation against the full integrated app.
- Writing or modifying any production code — this skill is read-only by design.
