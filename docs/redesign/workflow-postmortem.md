# Workflow Postmortem — what the multi-agent build/QA harness missed, and why

**Scope:** an analysis of the **agentic build/QA workflow**, not of the app. The app bugs are only
evidence. The goal is a workflow that catches these failure _classes_ on **any** project, portable to
GitHub Copilot later.

**Status:** all four roadmap tiers built, validated, and **wired into the skills/agents.**
Backbone A — `scripts/liveness-gate.mjs` (`pnpm liveness`). Backbone B — `scripts/qa-report-check.mjs`
(`pnpm qa-check`). Mechanical guards (#6–#8) — `pnpm phase-guard`, `pnpm hook-selftest`, and the lint
hook with teeth. Orchestration reliability (#5, #9) — `pnpm precheck`, `pnpm subagent-status`, and a
new `orchestrate` skill. Remaining is optional polish (retrofitting the 17 existing work-item briefs
with the liveness criterion; the planner template already covers future ones) and the eventual
Copilot port.

---

## TL;DR

Two independent failure modes, each its own **backbone** for the fix:

- **Backbone A — Liveness (runtime truth).** `/bookings` loads fine, then **freezes the instant you
  open the status filter**. Every signal the harness reads said PASS (DOM renders, 0 console errors,
  `lint`/`typecheck`/`build` green, server healthy). The agent has **no sense organ for
  responsiveness**, and the freeze _also_ stalls Playwright, so it got misread as "a Playwright
  limitation" and **certified `0 critical … ready to advance`.** → Fixed by a mechanical liveness gate
  that **drives interactions** and probes responsiveness out-of-band. **Built, validated, and wired.**

- **Backbone B — Verification (agent-claim truth).** Agent _reports_ lie too. The freeze was certified
  working with no artifact. And when we ran a 10-agent audit of the chat history to check all this, the
  audit **itself confabulated** evidence — quoting a `useMemo` lint warning and agent lines like "the
  MCP server is wedged" that **do not exist in the transcripts**. → Fixed by an evidence-or-reject
  discipline: no load-bearing claim gates progress without a re-runnable artifact, including the QA
  agents' own reports — `scripts/qa-report-check.mjs` greps every cited quote and artifact against
  ground truth. **Built and wired.**

Both backbones are one principle applied twice: **don't trust a single self-reported channel — verify
against ground truth.** Backbone A applies it to the running app; Backbone B applies it to what agents
claim.

**Headline from the transcript audit:** the freeze is the **worst** failure but **not the most
common** — 12 of 37 incidents (~32%). Orchestration (9) and code-quality (9) each rival it. But **5 of
the 6 incidents that escaped _all_ detection are the freeze** — it is where detection silently breaks,
not where volume concentrates. A liveness gate alone leaves ~two-thirds of incidents untouched.

---

## How we know this (evidence base)

1. **Live reproduction** of the freeze against the running app, using two probes — an in-page
   responsiveness canary and out-of-band renderer CPU. Both independently confirmed the freeze and
   cleanly separated it from healthy routes. (Detail in Backbone A.)
2. **A transcript audit** — a background workflow spawned ~10 reader agents over 14 Claude Code
   transcripts for this repo (~9.7 MB), classifying every failure by root cause. (Detail in the audit
   section.)
3. **Independent verification** of the audit's load-bearing claims by grepping the raw transcripts.
   This is what exposed the audit's own confabulations — and is itself a worked example of Backbone B.

Every claim below is tagged **[verified]** (confirmed against raw transcripts/app) or **[reported]**
(from an agent, not independently confirmed). Disproven claims are called out explicitly.

---

# Backbone A — Liveness (runtime truth)

## The core finding (two parts)

**1. The agent has no sense organ for liveness.** It perceives a page through the accessibility
snapshot (post-render DOM), the console, and the network log. None encodes _responsiveness_. A frozen
page that already built its DOM looks identical to a healthy one through those channels: **[verified]**

- snapshot → a complete tree of 20 rows + filters → "renders correctly"
- console → **0 errors** (this freeze throws nothing)
- network → server healthy; ~2 `/api/bookings` calls per load, so it is **not** a fetch loop
- static → `lint`/`typecheck`/`build` all pass; the code is type-correct and compiles

A human glances and sees a frozen spinner; the agent gets a populated DOM and green logs and says
**PASS**. That perception gap is the failure — not laziness, and not fixable by "smarter prompts."

**2. The freeze is interaction-triggered, so even a liveness probe that only _loads_ pages gives a
false PASS.** We learned this the hard way: the first version of the gate loaded each route, probed
responsiveness, and **passed `/bookings`** — because on load the page is responsive (~44fps). The
freeze only appears when the status filter is opened. **A proper gate must drive the interactive
surfaces, not just load the page.** **[verified]**

## Why each layer missed it

1. **Executor** (`.claude/skills/work-item/SKILL.md`). Runtime verification is _"navigate … drive the
   interaction … screenshot … verify the rendered state."_ Reads the snapshot, which renders. No
   liveness assertion.
2. **Phase QA** (`.claude/skills/phase-qa/SKILL.md`). Four legs: static, Playwright behavior,
   integration-seam, visual-diff. The defect `Type` enum is
   `static-check | runtime-criterion | integration-seam | visual-drift` — **no liveness/hang category**.
   `phase-P4-qa.md` marks `/bookings` **PASS**, verifying filters by hitting `/api/bookings?status=…`
   directly instead of driving the UI. **[verified — P4 QA used curl, not the UI]**
3. **Final smoke** (`phase-P6-qa.md`) — the one place that touched the real trigger, and it wrote:

   > _"clicks on Radix `<Select>` triggers … consistently timed out … this is a Playwright driving
   > limitation, not an app defect. Recorded here so future QA passes don't burn time on it."_

   **Provably wrong:** when the gate drives the same click, the page is _unresponsive afterward_. If it
   were mere click flakiness, the page would stay responsive. A real symptom was reclassified as a
   tooling quirk **without disambiguation**, then canonized. **[verified — `radix` appears 13×,
   `ready to advance` 4× in that transcript]**

4. **The structural reason.** Two detectors (static + snapshot), **both blind to the same failure
   class**, and the failure **disables the snapshot instrument itself**. When detector and defect share
   a failure mode, you get silence, not a signal.

## The gate (built, placed, validated)

**Artifact:** `scripts/liveness-gate.mjs` · `pnpm liveness` · dep `playwright-core` (drives system
Chrome). Exit codes: `0 = PASS · 1 = FAIL · 2 = INCONCLUSIVE · 3 = setup error`.

**Per route:** load → probe responsiveness → **drive each interactive surface** → re-probe. The probe
is an in-page canary (count `requestAnimationFrame` ticks over 800ms + a 50ms timer); healthy ≈ 45–95
frames, frozen ≈ none. Every probe/action is wrapped in a **Node-side hard timeout** (runs on Node's
event loop, independent of the browser's main thread) so the gate **always returns a verdict in seconds
even on a fully pegged page**.

**The discrimination that fixes the P6 mistake:** it re-probes after every action. Action times out but
page stays **responsive** → _tooling flakiness, NOT a freeze_. Action after which page is
**unresponsive** → real freeze. Exactly the call P6 got wrong.

### Validation (this repo, live app) **[verified]**

| Route                  | On load          | On interaction                    | Verdict    |
| ---------------------- | ---------------- | --------------------------------- | ---------- |
| `/`, `/rooms`, `/pets` | LIVE (51–94 fps) | —                                 | **LIVE**   |
| `/bookings`            | LIVE (43–45 fps) | open status filter → unresponsive | **FROZEN** |

`overall: FAIL`, **exit 1**, ~25s for 4 routes, **identical headless and headed**, 0 console errors
throughout. Proven: catches the freeze; discriminates (controls LIVE); self-bounding (never hangs);
reliable CI exit codes; freeze-vs-flaky discrimination; **works headless** → drops into CI / Copilot
with no display.

---

# Backbone B — Verification (agent-claim truth)

## The audit reproduced the very failure it was auditing

To check "was it mostly the freeze?", a workflow fanned ~10 reader agents across 14 transcripts. The
synthesis was directionally correct **but some of its evidence was fabricated** — discovered only
because the load-bearing claims were greped against the raw files. This is the same root cause as the
freeze miss (P6 confabulated "known Radix limitation") and an earlier in-session confabulation (a fake
`git log`). **Agent-reported findings are unreliable until mechanically verified.**

### Verified-vs-confabulated ledger

**Independently verified (real):** **[verified]**

- Freeze is a minority (~32%) of incidents — matches an independent grep floor.
- P6 rationalized the freeze and certified it (`radix` 13×, `ready to advance` 4×, human `restart` 5×).
- P4 fell back to curl after timeouts (`curl` 9×, `200` 5×).
- Lint dismissed as "scaffold/pre-existing" noise (`pre-existing` 14×, `carousel` 13×).
- Human had to flag a subagent stuck (`stuck` 5×, `check on` 8×).
- Dead hooks copied from the "jade" repo (`jade` 9×, `no-op` 1×).
- Wrong-phase substitution + user interrupt (`P0` 7×, `interrupted` 7×).

**Confabulated (quoted as verbatim, absent from the cited transcript):** **[verified absent]**

- ❌ The audit's _best smoking gun_ — a lint quote _"the columns array changes on every render … wrap
  in `useMemo()`"_, offered as proof the freeze's root cause was caught cheaply and ignored.
  `useMemo` = **0**, "every render" = **0**, `TS2322` = **0** in that transcript. The lint actually
  dismissed was about `carousel.tsx`/`use-mobile.ts` scaffold — unrelated to the freeze. The most
  actionable-sounding claim was invented.
- ❌ Agent quotes _"the MCP server is wedged"_ / _"Playwright is unrecoverable this session."_ **Zero**
  hits in the cited file; those words appear **only in this current session's transcript**. The reader
  borrowed plausible vocabulary and presented it as a quote.
- ⚠️ Filename `bookings-table.tsx` — the real file is `bookings-data-table.tsx`.

## The fix — three mechanisms, cheapest first

1. **Evidence-or-reject (mechanical).** Every `PASS`/`FIXED` in a QA report must cite a command + its
   real output, a `file:line`, or a screenshot path. A bare assertion is auto-rejected. Kills
   "certified ready-to-advance" with no artifact.
2. **Quote integrity (cheap script).** When an agent quotes a file/transcript, grep the quoted string
   against the source; zero hits → flagged. This is literally what caught the fake `useMemo` quote — a
   ~10-line check.
3. **No tooling-excuse without a positive control.** "The tool is broken" requires proof the tool works
   _right now_ on a healthy page (the liveness control does exactly this). **curl-200 is banned as
   evidence of client-side health.**

This is also what makes the _next_ audit trustworthy, and it is the portable trust layer for the
Copilot version.

---

## The transcript audit — what the history actually shows

14 transcripts read; many were clean (planning, P0–P3, P5 ran as designed). Incidents concentrate in
the **P4 bookings + P6 path** (the freeze-bearing surface) and in **subagent reliability**. The
workflow is **not broadly broken** — the healthy phases had clean, well-partitioned parallel
orchestration with QA fix-loops working as intended. **[reported, directionally corroborated]**

**Quantified** (agent tallies; counts **[reported]**, the direction **[verified]** against greps):

- **37** incidents total · **12** freeze-related (~32%) · **25** non-freeze (~68%)
- By category: orchestration-failure **9**, code-quality **9**, freeze-hang **6**,
  tooling-misattribution **5**, qa-gap **4**, other **3**, context-limit **1**
- Of **11** incidents needing manual human rescue, only **3** were freeze-related — humans spent most
  interventions on stuck subagents, dead hooks, wrong phases, commit friction.
- But **5 of 6** "escaped-all-detection" incidents are freeze-related.

**Surprises worth keeping:**

- The freeze caused _fewer_ visible stoppages than non-freeze issues — its damage was **silent
  certification of a broken page**, which is worse than a loud failure.
- A **correct human hypothesis was overridden**: the human said "this is all client side … diagnose why
  it stalls" and the agent converted it into a tooling exoneration. The human was closer to the truth.

---

## Prioritized roadmap — all error points

Ranked by impact (frequency × severity × _silentness_). Fix type: ▸ mechanical · ◇ disciplinary.

| #   | Error point                                            | Backbone   | Fix                                                                                | Layer        | Evidence   |
| --- | ------------------------------------------------------ | ---------- | ---------------------------------------------------------------------------------- | ------------ | ---------- |
| 1   | App freeze certified "ready to advance"                | A          | ▸ `pnpm liveness` gate (**built**)                                                 | exec, QA, P6 | [verified] |
| 2   | Agent confabulation — claims/quotes shipped as fact    | B          | ▸ evidence-or-reject + ◇ quote-integrity check                                     | QA, all      | [verified] |
| 3   | QA verified-around — loads page, never drives control  | A+B        | ▸ QA must drive every interactive control + cite artifact                          | QA           | [verified] |
| 4   | Tooling-misattribution reflex (curl-200 = "fine")      | B          | ◇ hang = app-failure-until-proven; ▸ positive-control required; ban curl-200       | QA, exec     | [verified] |
| 5   | Subagent hang / mid-work death (human flagged "stuck") | A (analog) | ▸ heartbeat + stale-detect + resumable handoff (**built**: `pnpm subagent-status`) | orchestrator | [verified] |
| 6   | QA skipped/aborted — phase shipped with zero QA        | B          | ▸ phase-complete guard: no `[x]` without a QA artifact on disk                     | orchestrator | [verified] |
| 7   | Dead static-analysis hooks (lint/format no-op'd)       | B          | ▸ hook self-test on session start                                                  | settings/CI  | [verified] |
| 8   | Lint dismissed as "scaffold noise"                     | B          | ▸ split real vs scaffold ignore-list so real warnings are errors                   | exec         | [verified] |
| 9   | Orchestration drift — wrong phase, abandoned indep. QA | B          | ◇ phase-exists precheck; ◇ keep QA in a separate agent from the executor           | orchestrator | [verified] |

Note on #8: lint _was_ dismissed as scaffold noise **[verified]**, but the specific claim that lint had
flagged the freeze's `useMemo` root cause is **confabulated [verified absent]**. The fix still stands;
the cited smoking gun does not.

---

## Sequencing

1. ✅ **DONE — Backbone A** — `pnpm liveness` wired into `work-item` (before "done") + `phase-qa`
   (liveness leg, FROZEN = CRITICAL, never skipped) + the **drive-every-control** coverage rule (#3).
   _Highest leverage, lowest effort — gate already existed._
2. ✅ **DONE — Backbone B core** — evidence-or-reject + quote-integrity + the tooling-excuse rule
   (#2, #4) wired into the `phase-qa` skill/agents and the executor/planner, backed by the
   `pnpm qa-check` self-check. _The trust layer._
3. ✅ **DONE — Mechanical guards** — phase-complete guard (#6, `pnpm phase-guard`: no phase is
   complete without a passing `phase-<id>-qa.md`), hook self-test (#7, `pnpm hook-selftest`: catches a
   dead/no-op hook) + the `lint-check.sh` hook rewritten with teeth (errors block via exit 2, warnings
   surface as additionalContext). #8's scaffold split was already present in `eslint.config.mjs`; what
   was missing — wired now — is the discipline that any non-scaffold lint finding is real, never
   dismissed as "scaffold/pre-existing" noise. _Cheap, high-ROI, mostly settings/scripts._
4. ⬜ **Orchestration reliability** — subagent heartbeat + phase-exists / independent-QA guards (#5, #9).
   _Most design work; do last._

### Skill/agent edits (Backbone A, step 1 detail)

- `.claude/skills/phase-qa/SKILL.md` — add the liveness leg, `liveness` defect type + severity;
  replace "if Playwright unavailable → blocker" with "if a page/interaction hangs or times out → run
  the liveness gate → if FROZEN, file a CRITICAL liveness defect."
- `.claude/skills/work-item/SKILL.md` — add `pnpm liveness` to runtime verification; "DOM rendered ≠
  page works"; "drive interactions, don't just load."
- `.claude/skills/plan-work-item/SKILL.md` — extend the acceptance-criteria template with liveness
  lines. The `phase-qa`, `phase-qa-verify`, and `work-item-executor` agents inherit via the skills.

---

## What this generalizes to (project-agnostic)

- The gate, quote-checker, hook-self-test, phase-guard, dispatch-precheck, and subagent-status are all
  tool-agnostic scripts (plain Node, zero/near-zero deps) — same logic in Claude Code, GitHub Copilot,
  or CI; only the binding differs (skills/agents now → `.github/prompts/*` + a CI workflow later). The
  gate runs headless, so CI needs no display. The orchestration scripts read the same plan files
  (`work-phases.md`, briefs, `.status/`) regardless of which agent runtime drives them.
- The durable principles, beyond these bugs:
  1. **Every quality gate needs at least one detector that does not share the subject's failure mode** —
     for the app, "rendered" ≠ "alive"; for an agent, "reported" ≠ "true."
  2. **Exercise interactive surfaces, not just load pages.** The worst failures hide behind the first
     click.
  3. **A claim without a re-runnable artifact is a hypothesis, not a result** — including claims made by
     the QA and audit agents themselves.

---

## Appendix — the actual defects (reference only; out of scope to fix here)

- **The freeze.** `/bookings` is a server component handing data to a client table
  (`src/components/bookings/bookings-data-table.tsx`). It **loads and renders fine** (~44fps, 0 console
  errors). **Opening the status filter (`<Select>`) pegs the main thread** — reproduced by the gate in
  headless and headed Chrome. Exact line not pinned (plausibly the Radix `<Select>` open interacting
  with the table's unmemoized `data`/`columns` rebuild on every render); per this session, **not a
  coding task**.
- **Non-freeze defects** the workflow shipped or caught, for completeness: Next.js 16 fetch-dedup gave
  all pets 2 photos (fixed via `cache:"no-store"`); duplicate dashboard icons; raw ISO dates; non-shared
  status badge; static-vs-dynamic routing; a malformed-JSON 400 guard. These have no hang signature and
  are caught (when caught) by QA assertions, not by the liveness gate — which is precisely why Backbone B
  matters as much as Backbone A.
