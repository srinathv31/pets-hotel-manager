#!/usr/bin/env node
// phase-guard.mjs — mechanical guard #6: a phase is not "complete" until it has a QA artifact
// on disk that passes qa-check. This is the orchestrator-side enforcement that makes the
// Backbone B self-check actually gate progress.
//
// The failure it prevents: a phase's work-items all flipped to [x] (and the phase advanced)
// with NO QA pass ever run — which is how a frozen page got certified "ready to advance".
//
// It reads docs/redesign/work-phases.md, groups checklist items by phase (Wx.y → Px), and for
// each phase where EVERY item is [x] it requires:
//   1. docs/redesign/phase-<id>-qa.md to exist (a QA pass actually happened), and
//   2. that report to pass `qa-report-check.mjs` (the evidence/quote check) — so the artifact
//      isn't just present but is itself trustworthy.
//
// Usage:
//   node scripts/phase-guard.mjs [--phases <work-phases.md>] [P4]
//     no Pid  → check every phase that is fully [x]
//     Pid     → check just that phase (even reports its in-progress status)
//
// Exit: 0 = every completed phase is guarded by a passing QA artifact · 1 = a completed phase
// is missing/failing QA · 2 = setup error (work-phases.md unreadable).
//
// Zero deps beyond node + a sibling spawn of qa-report-check.mjs.

import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const QA_CHECK = join(REPO_ROOT, "scripts", "qa-report-check.mjs");

function parseArgs(argv) {
  let phasesPath = join(REPO_ROOT, "docs", "redesign", "work-phases.md");
  let only = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--phases") phasesPath = resolve(process.cwd(), argv[++i]);
    else if (/^P\d+$/i.test(argv[i])) only = argv[i].toUpperCase();
  }
  return { phasesPath, only };
}

// Collect checklist items and group them by the phase encoded in the work-item id (W4.2 → P4).
function parsePhases(content) {
  const phases = new Map(); // "P4" -> { items: [{id, done}] }
  const re = /^\s*-\s*\[( |x|X)\]\s*(W(\d+)\.\d+)/gm;
  let m;
  while ((m = re.exec(content)) !== null) {
    const done = m[1].toLowerCase() === "x";
    const id = m[2];
    const phase = "P" + m[3];
    if (!phases.has(phase)) phases.set(phase, { items: [] });
    phases.get(phase).items.push({ id, done });
  }
  return phases;
}

function qaReportPath(phase) {
  return join(REPO_ROOT, "docs", "redesign", `phase-${phase}-qa.md`);
}

function qaCheckPasses(reportPath) {
  const r = spawnSync(process.execPath, [QA_CHECK, reportPath], { encoding: "utf8" });
  return { ok: r.status === 0, status: r.status, out: (r.stdout || "") + (r.stderr || "") };
}

function main() {
  const { phasesPath, only } = parseArgs(process.argv.slice(2));
  let content;
  try {
    content = readFileSync(phasesPath, "utf8");
  } catch {
    console.error(`phase-guard: cannot read ${phasesPath}`);
    process.exit(2);
  }

  const phases = parsePhases(content);
  if (phases.size === 0) {
    console.error(`phase-guard: no "- [ ] Wx.y" checklist items found in ${phasesPath}`);
    process.exit(2);
  }

  const ordered = [...phases.keys()].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const targets = only ? ordered.filter((p) => p === only) : ordered;
  if (only && targets.length === 0) {
    console.error(`phase-guard: phase ${only} not found in the checklist`);
    process.exit(2);
  }

  let violations = 0;
  for (const phase of targets) {
    const { items } = phases.get(phase);
    const doneCount = items.filter((i) => i.done).length;
    const allDone = items.length > 0 && doneCount === items.length;

    if (!allDone) {
      console.log(`• ${phase}: in progress (${doneCount}/${items.length} items) — QA not required yet`);
      continue;
    }

    const report = qaReportPath(phase);
    if (!existsSync(report)) {
      console.log(`✗ ${phase}: all ${items.length} items [x] but NO QA report (docs/redesign/phase-${phase}-qa.md) — phase cannot be considered complete`);
      violations++;
      continue;
    }
    const qa = qaCheckPasses(report);
    if (!qa.ok) {
      console.log(`✗ ${phase}: QA report exists but FAILS qa-check (exit ${qa.status}) — fix the report's evidence before advancing`);
      const detail = qa.out.split("\n").filter((l) => /✗|violation/.test(l)).slice(0, 4);
      for (const d of detail) console.log(`    ${d.trim()}`);
      violations++;
      continue;
    }
    console.log(`✓ ${phase}: complete and guarded (phase-${phase}-qa.md passes qa-check)`);
  }

  console.log(`\nphase-guard: ${targets.length} phase(s) checked · ${violations} unguarded`);
  process.exit(violations > 0 ? 1 : 0);
}

main();
