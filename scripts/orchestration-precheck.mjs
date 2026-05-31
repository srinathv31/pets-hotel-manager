#!/usr/bin/env node
// orchestration-precheck.mjs — mechanical guard #9: verify a dispatch is legal BEFORE the
// orchestrator spawns a subagent on it. This is the forward complement to phase-guard.mjs
// (which checks a phase is complete AFTER the fact): the precheck refuses work that would
// drift the build off the dependency graph.
//
// The failures it prevents (all [verified] in the transcript audit):
//   - wrong-phase substitution — dispatching a P0 item while the build is actually at P4
//   - dispatching a work-item whose `Depends on:` predecessors aren't merged yet
//   - re-dispatching an item already marked [x] (wasted/contradictory work)
//   - advancing to a phase while an earlier phase is incomplete or not QA-guarded
//   - dispatching against a brief file that doesn't exist
//
// Usage:
//   node scripts/orchestration-precheck.mjs W4.2     # before dispatching work-item W4.2
//   node scripts/orchestration-precheck.mjs P4       # before starting/advancing to phase P4
//   node scripts/orchestration-precheck.mjs --phases <work-phases.md> <id>
//
// Exit: 0 = safe to dispatch · 1 = blocked (preconditions unmet) · 2 = setup error.
//
// Phase ordering is taken from the checklist's numeric order (P0<P1<…); work-item deps are
// read from each brief's `**Depends on:**` line. No prose-dependency parsing (too fragile).

import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REDESIGN = join(REPO_ROOT, "docs", "redesign");
const PHASE_GUARD = join(REPO_ROOT, "scripts", "phase-guard.mjs");

function parseArgs(argv) {
  let phasesPath = join(REDESIGN, "work-phases.md");
  let id = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--phases") phasesPath = resolve(process.cwd(), argv[++i]);
    else if (/^(P\d+|W\d+\.\d+)$/i.test(argv[i])) id = argv[i].toUpperCase();
  }
  return { phasesPath, id };
}

function parseChecklist(content) {
  const items = []; // {id, phase, done}
  const re = /^\s*-\s*\[( |x|X)\]\s*(W(\d+)\.\d+)/gm;
  let m;
  while ((m = re.exec(content)) !== null) {
    items.push({ id: m[2], phase: "P" + m[3], done: m[1].toLowerCase() === "x" });
  }
  return items;
}

function briefPath(id) {
  return join(REDESIGN, `work-item-${id}.md`);
}

function readDeps(id) {
  const p = briefPath(id);
  if (!existsSync(p)) return null; // signal: brief missing
  const body = readFileSync(p, "utf8");
  const m = body.match(/^\*\*Depends on:\*\*\s*(.+)$/m);
  if (!m) return [];
  const raw = m[1].trim();
  if (/^none$/i.test(raw)) return [];
  return (raw.match(/W\d+\.\d+/g) || []).map((s) => s.toUpperCase());
}

function phaseOrder(items) {
  return [...new Set(items.map((i) => i.phase))].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

function phaseGuarded(phase) {
  const r = spawnSync(process.execPath, [PHASE_GUARD, phase], { encoding: "utf8" });
  return r.status === 0;
}

function checkWorkItem(id, items) {
  const fails = [];
  const self = items.find((i) => i.id === id);
  if (!self) fails.push(`work-item ${id} is not in the progress checklist`);

  const deps = readDeps(id);
  if (deps === null) {
    fails.push(`brief docs/redesign/work-item-${id}.md does not exist`);
  } else {
    for (const dep of deps) {
      const d = items.find((i) => i.id === dep);
      if (!d) fails.push(`dependency ${dep} is not in the checklist (broken Depends-on)`);
      else if (!d.done) fails.push(`dependency ${dep} is not yet complete (still [ ]) — merge it first`);
    }
  }
  if (self?.done) {
    fails.push(`${id} is already marked [x] — re-dispatching it is wrong-phase drift; pick the next open item`);
  }
  // upstream-phase guard: every earlier phase must be fully complete
  if (self) {
    const order = phaseOrder(items);
    const myIdx = order.indexOf(self.phase);
    for (let p = 0; p < myIdx; p++) {
      const ph = order[p];
      const open = items.filter((i) => i.phase === ph && !i.done).map((i) => i.id);
      if (open.length) fails.push(`upstream phase ${ph} still has open items (${open.join(", ")}) — ${self.phase} should not run yet`);
    }
  }
  return fails;
}

function checkPhase(phase, items) {
  const fails = [];
  const order = phaseOrder(items);
  if (!order.includes(phase)) {
    fails.push(`phase ${phase} does not exist in the checklist (phases: ${order.join(", ")})`);
    return fails;
  }
  const myIdx = order.indexOf(phase);
  for (let p = 0; p < myIdx; p++) {
    const ph = order[p];
    const open = items.filter((i) => i.phase === ph && !i.done).map((i) => i.id);
    if (open.length) {
      fails.push(`earlier phase ${ph} is incomplete (${open.join(", ")}) — cannot advance to ${phase}`);
    } else if (!phaseGuarded(ph)) {
      fails.push(`earlier phase ${ph} is all [x] but NOT QA-guarded (phase-guard fails) — advancing to ${phase} would skip its QA`);
    }
  }
  return fails;
}

function main() {
  const { phasesPath, id } = parseArgs(process.argv.slice(2));
  if (!id) {
    console.error("orchestration-precheck: pass a work-item (W4.2) or phase (P4) id");
    console.error("usage: node scripts/orchestration-precheck.mjs [--phases <file>] <id>");
    process.exit(2);
  }
  let content;
  try {
    content = readFileSync(phasesPath, "utf8");
  } catch {
    console.error(`orchestration-precheck: cannot read ${phasesPath}`);
    process.exit(2);
  }
  const items = parseChecklist(content);
  if (items.length === 0) {
    console.error(`orchestration-precheck: no checklist items found in ${phasesPath}`);
    process.exit(2);
  }

  const fails = /^P\d+$/.test(id) ? checkPhase(id, items) : checkWorkItem(id, items);

  if (fails.length === 0) {
    console.log(`✓ ${id}: safe to dispatch — preconditions met`);
    process.exit(0);
  }
  console.log(`✗ ${id}: NOT safe to dispatch`);
  for (const f of fails) console.log(`  - ${f}`);
  console.log(`\norchestration-precheck: ${fails.length} blocker(s)`);
  process.exit(1);
}

main();
