---
name: orchestrate
description: Drive a multi-agent redesign/feature build — dispatch work-item executors and phase-qa across phases, supervise them, and gate phase transitions. Use when an agent is running the orchestration session for a plan produced by plan-work-item (docs/redesign/work-phases.md + work-item-*.md + contracts.md): deciding what to dispatch, watching subagents for stalls, running QA at phase boundaries, and advancing phases. This is the role that spawns and supervises; it does not implement work-items or write production code itself.
---

# Orchestrate workflow

This skill is the operating procedure for the **orchestrator** — the session that turns a plan (`docs/redesign/work-phases.md`, the `work-item-*.md` briefs, `contracts.md`) into a built, QA'd result by dispatching subagents. It does **not** implement work-items (that's `work-item` via `work-item-executor`) and does **not** run QA itself (that's `phase-qa`). Its whole job is _dispatch, supervise, gate_ — and that is exactly where this harness has historically drifted: wrong-phase dispatches, subagents that hung until a human noticed, and QA folded into the agent that wrote the code. The disciplines below are mechanical where they can be.

Three failure modes this skill exists to prevent, all observed in the build history:

- **Orchestration drift** — dispatching the wrong phase/item, or re-running a done item.
- **Silent subagent death** — a subagent hangs mid-work and nobody notices until a human asks "is it stuck?"
- **Self-certifying QA** — the agent that wrote the code also signs off on it.

## 1. Precheck before every dispatch (no blind spawns)

Before spawning a subagent on a work-item or starting a phase, run the precheck:

```bash
pnpm precheck W4.2      # before dispatching a work-item
pnpm precheck P4        # before starting / advancing to a phase
```

`scripts/orchestration-precheck.mjs` exits `0` only when the dispatch is legal. It refuses:

- a work-item whose brief doesn't exist, or that isn't in the checklist
- a work-item already marked `[x]` (re-dispatch = drift — pick the next open item)
- a work-item whose `Depends on:` predecessors aren't merged yet
- a phase while an earlier phase is incomplete **or** not QA-guarded

Exit `1` means do **not** dispatch — fix the precondition first. This is the forward complement to `phase-guard` (which checks completeness after the fact). Never spawn against a red precheck because "it's probably fine."

**Parallel within a phase:** the briefs marked `parallel` in the phase table have non-overlapping `Files this item creates / edits` sets — you may dispatch them concurrently. `sequential` items wait for their predecessor. Precheck each one regardless; it's cheap.

## 2. Dispatch, then watch (the heartbeat)

Every dispatched `work-item-executor` maintains a status file at `docs/redesign/.status/<work-item-id>.json` — it writes `running` at start, bumps `lastBeat` + `step` at each milestone, and sets `done` or `blocked` at the end. That file is the subagent's heartbeat; it is how you tell "still working" from "wedged" without guessing.

Poll it between turns (especially when you dispatched subagents in the background):

```bash
pnpm subagent-status               # all tracked subagents; flags stale `running` ones
pnpm subagent-status --stale-min 5 # tighter window for short items
```

- `running` + fresh beat → leave it alone.
- **STUCK candidate** (running, no beat past the window) → it has likely hung. Do not wait for a human to flag it. Check its last `step`, then either nudge it (if it's a background task you can resume) or **replace** it (§3).
- `blocked` → the subagent hit something it correctly refused to guess on (e.g. a `contracts.md` mismatch). Read its `note`, resolve the blocker, and re-dispatch.
- `done` → verify its acceptance criteria are actually ticked in `work-phases.md` before treating the item as merged.

Exit `1` from `subagent-status` means at least one stuck subagent needs attention; exit `2` means a status file is malformed (the convention itself broke — investigate, don't ignore).

## 3. Stuck recovery via resumable handoff (don't restart from zero)

When you replace a stuck or dead subagent, the new one should **continue**, not restart. The status file carries the handoff state: `criteriaDone` (acceptance criteria already verified) and `filesTouched` (files already edited). Spawn the replacement with that context — "W4.2 was mid-flight; `criteriaDone` = [exports, typecheck], `filesTouched` = [...]; resume from there, re-verify before completing." Re-running the whole item from scratch wastes work and risks half-applied edits colliding.

If the handoff state is missing or untrustworthy (e.g. the subagent died before writing a beat), it's safer to reset the item's edits and re-dispatch clean — but say so explicitly; don't silently double-apply.

## 4. QA stays in a separate agent — always

At a phase boundary (every parallel item in the phase marked `[x]`), run QA by spawning **`phase-qa`** (thorough, first pass) or **`phase-qa-verify`** (later passes) — a different agent from the executors that built the phase. Never let a `work-item-executor` certify its own phase, and never skip QA to "save a pass." The agent that wrote the code shares the code's blind spots; independent QA is the only leg that doesn't. QA is read-only and produces `docs/redesign/phase-<id>-qa.md`; you dispatch fixes from its defect list as new `work-item-executor` runs (inline defect briefs), then re-QA with `phase-qa-verify`.

## 5. Gate the phase transition

A phase is **not** done because its boxes are checked. Before advancing:

```bash
pnpm phase-guard P4        # all items [x] AND a passing phase-<id>-qa.md on disk
pnpm precheck P5           # earlier phases complete + QA-guarded before starting the next
```

`phase-guard` exit `0` is the gate: it requires the QA artifact to exist _and_ pass `qa-check` (no confabulated/uncited QA). Only then dispatch the next phase. Phases are merge barriers — do not let a downstream phase start against an unguarded upstream one.

## The loop, in one line

`precheck → dispatch (parallel where safe) → watch heartbeats → recover stuck via handoff → QA in a separate agent → phase-guard → precheck next phase.`

## What this skill does not cover

- Implementing a work-item — `work-item` skill via `work-item-executor`.
- Running the QA battery — `phase-qa` / `phase-qa-verify`.
- Producing or re-planning the plan — `plan-work-item`.
- Writing production code — the orchestrator never edits `src/`; it dispatches agents that do.
