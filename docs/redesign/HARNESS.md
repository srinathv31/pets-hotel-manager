# The Build/QA Harness — a guide for AI agents

You are an AI agent working on a project that uses this multi-agent build/QA harness. This document
explains **what the harness is, why it exists, the roles in it, and how to fit your current task into
it.** Read it before you start. It is project-agnostic: the scripts and disciplines move to any repo;
only the route list, plan files, and binding (Claude Code skills/agents + the `execute-phase` workflow
→ GitHub Copilot prompts → CI) differ.

If you only read one thing, read this: **every quality gate here has at least one detector that does
not share the subject's failure mode.** "Rendered" ≠ "alive." "Reported" ≠ "true." A claim without a
re-runnable artifact is a hypothesis, not a result — including claims made by QA agents and by you.

---

## 1. Why this harness exists (the failure it was built around)

A multi-agent build shipped a page (`/bookings`) that **froze the browser the instant you opened a
filter** — and nothing caught it. The page rendered a full DOM, logged zero console errors, built
clean, and the server returned 200s. Every signal the agents read said PASS. The freeze also stalled
the browser-automation tool, so the agents concluded "that's a tooling limitation" and **certified the
broken page "ready to advance."**

Two distinct root causes came out of the postmortem (`workflow-postmortem.md`), and the harness has a
**backbone** for each:

- **Backbone A — Liveness (runtime truth).** Agents perceive a page through the accessibility snapshot,
  console, and network log. None of those encodes _responsiveness_. A frozen-but-rendered page looks
  identical to a healthy one. There was no sense organ for liveness.
- **Backbone B — Verification (agent-claim truth).** Agent reports themselves are unreliable. The
  freeze was certified with no artifact; later, an audit of the history _confabulated_ evidence —
  quoting a lint warning and agent lines that did not exist in the transcripts. Plausible-sounding
  claims are the easiest thing to fabricate and the hardest to catch by eye.

Both backbones are the same principle applied twice: **don't trust a single self-reported channel —
verify against ground truth.** Everything below is built on that.

---

## 2. The mental model

A build is decomposed into **phases** (P0, P1, …), each containing **work-items** (W0.1, W4.2, …).
Work-items within a phase run in parallel when their file sets don't overlap, sequential when they
depend on each other — and that overlap is decided **mechanically** by `pnpm phase-items`, not by a
brief's self-report. Phases are **merge barriers**: you do not advance until the current phase is
complete _and QA-passed_.

Four roles, each with its own skill/agent definition. **Keep them separate** — the agent that writes
code must never be the one that certifies it (they share blind spots):

| Role             | Skill / agent                                                                   | Does                                                                                            | Never does                           |
| ---------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------ |
| **Planner**      | `plan-work-item`                                                                | Decomposes a brief into `work-phases.md`, `contracts.md`, and one `work-item-<id>.md` per chunk | Implement anything                   |
| **Orchestrator** | `orchestrate` (router) → `run-phase` / `drive-build` + `execute-phase` workflow | Builds each phase via the workflow engine: dispatch executors + QA, supervise, gate transitions | Write production code                |
| **Executor**     | `work-item` skill / `work-item-executor` agent                                  | Implements exactly one work-item, scoped to its brief                                           | Advance phases; certify its own work |
| **QA**           | `phase-qa` skill / `phase-qa` + `phase-qa-verify` agents                        | Validates a completed phase, read-only, produces a defect list                                  | Edit production code                 |

The plan lives in `docs/redesign/`:
`work-phases.md` (the orchestrator's map: phase table + dependency graph + progress checklist),
`contracts.md` (the typed surfaces between work-items), and `work-item-<id>.md` (one self-contained
brief per chunk, the entire prompt for one executor).

Orchestration of that plan now runs as **code, not prose**: on Claude Code, the `execute-phase`
workflow (`.claude/workflows/execute-phase.js`) is the deterministic per-phase engine, driven by the
`run-phase` (manual) or `drive-build` (autonomous) conductors. See §4.

---

## 3. The tooling — seven scripts, each a detector with teeth

All are plain Node (zero/near-zero deps), runnable from any agent runtime or CI. Run via `pnpm <name>`.
**Exit code is the contract** — automate on it; don't parse prose.

| Command                  | Backbone / guard | What it checks                                                                                                                                                                                               | Exit codes                                                        |
| ------------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `pnpm liveness`          | A                | Loads each route, **drives every interactive control**, re-probes responsiveness out-of-band. Catches frozen-on-interaction pages.                                                                           | `0` live · `1` FROZEN · `2` inconclusive · `3` setup              |
| `pnpm qa-check <report>` | B                | Greps a QA report's claims against ground truth: cited screenshots/`file:line` must resolve; file-attributed quotes must actually appear in the file.                                                        | `0` clean · `1` missing-artifact / confabulated-quote · `2` usage |
| `pnpm phase-guard [Pid]` | #6               | A phase isn't complete until every item is `[x]` **and** a `phase-<id>-qa.md` exists that passes `qa-check`.                                                                                                 | `0` guarded · `1` unguarded · `2` setup                           |
| `pnpm hook-selftest`     | #7               | Feeds the lint/format hooks a known-bad fixture; fails if a hook is dead/no-op.                                                                                                                              | `0` alive · `1` a hook is dead · `2` setup                        |
| `pnpm precheck <id>`     | #9               | Refuses an illegal dispatch _before_ spawning: missing brief, item already `[x]`, unmet `Depends on:`, or a phase with incomplete/unguarded upstream.                                                        | `0` safe · `1` blocked · `2` setup                                |
| `pnpm subagent-status`   | #5               | Reads `docs/redesign/.status/<id>.json` heartbeats; flags a `running` subagent with a stale `lastBeat` as STUCK; carries handoff state.                                                                      | `0` healthy · `1` a subagent is stuck · `2` malformed             |
| `pnpm phase-items <Pid>` | dispatch         | Deterministically parses a phase's items from `work-phases.md` + briefs; emits each item's file set and computes parallel-safety from **real file-set overlap**, overriding a brief's "Parallel-safe" claim. | `0` parsed · `2` setup                                            |

Plus the live **lint hook** (`.claude/hooks/lint-check.sh`): on edit, ESLint **errors block** the agent
(exit 2), **warnings surface** as visible context. Scaffold is excluded at the config level, so any
finding on a non-scaffold file is real — never dismiss it as "scaffold/pre-existing noise."

---

## 4. How to fit YOUR task into the harness

First decide which role you are. The task framing tells you:

### You're given a design/spec to break down → you are the **Planner**

Run the `plan-work-item` skill. Produce `work-phases.md` (phases, parallel/sequential, dependency
graph, progress checklist), `contracts.md` (exact typed surfaces), and one `work-item-<id>.md` per
chunk. Every UI work-item's acceptance criteria **must** include a liveness criterion ("every
interactive control opens and the route stays responsive; `pnpm liveness` exits 0") and must be phrased
so each is checkable against an artifact, not a subjective "looks right." Keep parallel items'
`Files this item creates / edits` sets genuinely disjoint — `pnpm phase-items` will catch and serialize
any overlap, so a "Parallel-safe: yes" line that shares a file just becomes a wasted serialization.
Hand off; do not implement.

### You're running the build → you are the **Orchestrator**

Orchestration runs on the **`execute-phase` workflow** (`.claude/workflows/execute-phase.js`) — the
deterministic per-phase engine — invoked through one of two conductors. The `orchestrate` skill is now
a thin router to them; you do **not** hand-drive the dispatch loop in prose.

- **`run-phase` (manual — option A):** build ONE phase, then stop at the merge barrier for human review.
  Use for phases you want to scrutinize. Advance by invoking it again for the next phase.
- **`drive-build` (autonomous — option B):** drive many phases to completion, supervising each and
  advancing across barriers. `auto` runs through green barriers and halts on any failure or stuck
  phase; `supervised` pauses at each barrier for a go-ahead.

Each phase build is one workflow run with this pipeline:
`read plan (pnpm phase-items) → build (parallel iff file sets disjoint, else serial) → ONE whole-repo
gate (lint · typecheck · test · liveness, against a single dev server, with a bounded fix loop) → QA in
a separate agent + qa-check → phase-guard.`
It returns a structured verdict and **never advances** — the merge barrier is the conductor's (or the
human's) call.

The reliability rules the conductor enforces (especially `drive-build`):

- `pnpm precheck <Pid>` before launching a phase. Red precheck = do not launch.
- Watch the run via the heartbeat: poll `pnpm subagent-status` on an interval. A STUCK subagent (stale
  `lastBeat`) or a missed wall-clock deadline → **kill and resume once** (cheap — the cached prefix
  re-runs instantly); still stuck → **escalate to a human.** Never an unbounded wait, never a silent
  infinite retry.
- Parallel dispatch happens **only** when `pnpm phase-items` proves the items' file sets disjoint — a
  brief's self-reported "parallel-safe" claim does not override real overlap.
- After the verdict, independently re-run `pnpm phase-guard <Pid>` (don't trust the verdict's
  self-report). Advance only on exit 0, then `pnpm precheck P<next>`.

### You're assigned one work-item ID → you are the **Executor**

Run the `work-item` skill. Read the brief end-to-end + everything in its "Inputs to read" block.

- `pnpm hook-selftest` once at session start (a dead hook = no inline protection).
- Write your heartbeat: `docs/redesign/.status/<id>.json` with `state:"running"`, bump `lastBeat`/`step`
  at each milestone, keep `criteriaDone`/`filesTouched` current.
- Stay **scoped to the brief's file list.** Honor every "Out of scope" bullet and the architectural
  rules in `work-phases.md`. Match `contracts.md` verbatim. If anything is ambiguous, **pause and ask**
  — don't guess; set `state:"blocked"` with a `note`.
- Verify with `pnpm lint` / `pnpm typecheck` / `pnpm test`. For any UI item, **actually open every
  control** via the browser tool (not a presence check), then `pnpm liveness`. A `FROZEN` verdict is a
  defect in **your** work — fix it; do not blame tooling. _(Under the `execute-phase` workflow you run
  static self-checks only — the phase gate runs `pnpm test` + `pnpm liveness` once against a single dev
  server, so don't start your own and contend for port 3000.)_
- Check a box only with a concrete artifact behind it (command + real output, screenshot, `file:line`).
  Flip `[x]` in `work-phases.md`, set `state:"done"`. Don't advance phases.

### You're validating a finished phase → you are **QA**

Run the `phase-qa` skill (thorough first pass, or `phase-qa-verify` for later passes). **Read-only on
production code.** Legs: static (typecheck + build), **the liveness gate (never skipped, both modes)**,
runtime checks via the browser tool (drive every control), integration seams, visual diff.

- A `FROZEN` verdict is a **CRITICAL liveness defect** — never downgrade it to "a Playwright/Radix
  limitation," never accept a `curl` 200 as proof a client page is alive.
- Every claim in your report cites ground truth. Quote files verbatim with `path:line`. Before handing
  off, run `pnpm qa-check <your-report>` — exit 1 means a citation is missing or a quote is
  confabulated; fix the report first.
- Never conclude "the tool is broken" without a positive control proving it works on a healthy subject
  right now.

---

## 5. The disciplines that bind all roles

1. **Evidence-or-reject.** Every load-bearing claim — a PASS, a FIXED, a checked box — cites a
   re-runnable artifact (command + real output, `file:line`, or a screenshot that exists). A bare
   assertion does not gate progress. This applies to a workflow's own verdict too: re-run
   `phase-guard` rather than trusting the value it returns.
2. **Quotes are verbatim and sourced.** Never reconstruct a quote from memory or paraphrase into
   quotation marks. `pnpm qa-check` enforces this mechanically.
3. **Exercise interactive surfaces, don't just load pages.** The worst failures hide behind the first
   click. "DOM rendered" is not the claim "the page works."
4. **No tooling-excuse without a positive control.** A hang is an app failure until proven otherwise.
   `curl` 200 is never client-side health evidence.
5. **Keep QA separate from execution.** The agent that wrote the code shares its blind spots.
6. **A phase isn't done because boxes are checked** — it's done when `phase-guard` passes (boxes +
   a QA artifact that itself passes `qa-check`).
7. **Heartbeat or be replaced.** A subagent with no fresh `lastBeat` is indistinguishable from a hung
   one; keep your status file current. Supervision is bounded: stuck → resume once → escalate.
8. **Ground truth overrides self-report for dispatch, too.** Parallel-safety is computed from real
   file-set overlap (`pnpm phase-items`), not from a brief's claim.

---

## 6. Porting this to a new project

1. Copy `scripts/{liveness-gate,qa-report-check,phase-guard,hook-selftest,orchestration-precheck,subagent-status,phase-items}.mjs`
   and the `.claude/hooks/` lint/format hooks; add the seven `pnpm` scripts to `package.json`.
2. **Edit `liveness-gate.mjs`'s `BASE_URL` + `ROUTES` array** — list each route and the interactions
   that exercise its controls. The gate only catches a freeze on an interaction it actually drives.
3. The other six scripts read the plan files (`work-phases.md`, `work-item-*.md`, `.status/`) and need
   no per-project edits beyond matching that layout.
4. `.gitignore` runtime state: `docs/redesign/.status/`, plus local agent-runtime files.
5. Bind the roles to your runtime: Claude Code uses `.claude/skills/*` + `.claude/agents/*`, and binds
   orchestration to the **`execute-phase` workflow** (`.claude/workflows/`) driven by the `run-phase` /
   `drive-build` skills; a Copilot port maps the same prose to `.github/prompts/*` and re-implements the
   per-phase loop as a prompt or a CI job; CI runs the scripts directly (the liveness gate is headless,
   so no display needed — swap `playwright-core` for `playwright` + `playwright install` for a
   self-contained runner).

The scripts are the portable trust layer. The skills/agents — and, on Claude Code, the `execute-phase`
workflow — are the binding that tells an agent _when_ to run them. Reproduce the scripts and the harness
moves intact; the orchestration loop is **code** where the runtime supports it (Claude Code's Workflow
engine) and **prose** where it doesn't (Copilot/CI), but it always sits on top of the same detectors.
