#!/usr/bin/env node
// subagent-status.mjs — mechanical guard #5: surface stuck/dead subagents and carry
// resumable-handoff state, so a hung work-item doesn't sit silently until a human notices.
//
// The failure it prevents [verified]: a subagent hung mid-work and the HUMAN had to flag it
// ("check on", "stuck"). There was no heartbeat, so "still working" and "wedged" looked
// identical to the orchestrator — the same perception gap as the freeze, one layer up.
//
// The convention: each work-item subagent maintains a status file at
//   docs/redesign/.status/<work-item-id>.json
// with this shape (the subagent writes it; the orchestrator reads it):
//   {
//     "id": "W4.2",
//     "state": "running" | "done" | "blocked",
//     "startedAt":  <unix-ms>,        // set once at dispatch
//     "lastBeat":   <unix-ms>,        // bumped at each milestone (a "heartbeat")
//     "step": "implementing data-table",   // human-readable current step
//     "criteriaDone": ["exports", "typecheck"],   // for resumable handoff
//     "filesTouched": ["src/.../x.tsx"],          // for resumable handoff
//     "note": "blocked on contracts.md mismatch"  // why, if blocked
//   }
//
// This script validates those files and flags any `running` one whose lastBeat is older than
// the staleness window (default 10 min) — a candidate stuck subagent to check on or replace.
// Because the heartbeat is just a file mtime/field, the orchestrator can poll it between turns
// when it dispatches subagents in the background.
//
// Usage:
//   node scripts/subagent-status.mjs                 # report all; flag stale running ones
//   node scripts/subagent-status.mjs --stale-min 5   # custom staleness window (minutes)
//   node scripts/subagent-status.mjs --now <unix-ms> # fixed clock (for tests/determinism)
//
// Exit: 0 = no stuck subagents (all running ones are fresh; done/blocked are fine) ·
//       1 = at least one stale `running` subagent (stuck candidate) ·
//       2 = a malformed status file (the convention itself is broken).

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const STATUS_DIR = join(REPO_ROOT, "docs", "redesign", ".status");
const STATES = new Set(["running", "done", "blocked"]);

function parseArgs(argv) {
  let staleMin = 10;
  let now = null;
  let dir = STATUS_DIR;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--stale-min") staleMin = Number(argv[++i]);
    else if (argv[i] === "--now") now = Number(argv[++i]);
    else if (argv[i] === "--dir") dir = resolve(process.cwd(), argv[++i]);
  }
  return { staleMin, now, dir };
}

function main() {
  const { staleMin, now: nowArg, dir } = parseArgs(process.argv.slice(2));
  // Deterministic clock: --now wins; else newest lastBeat across files (avoids Date.now so the
  // script is reproducible and testable); else fall back to file mtimes only.
  if (!existsSync(dir)) {
    console.log(`subagent-status: no status dir (${dir.replace(REPO_ROOT + "/", "")}) — no subagents tracked`);
    process.exit(0);
  }
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  if (files.length === 0) {
    console.log("subagent-status: status dir empty — no subagents tracked");
    process.exit(0);
  }

  const records = [];
  let malformed = 0;
  for (const f of files) {
    const p = join(dir, f);
    let data;
    try {
      data = JSON.parse(readFileSync(p, "utf8"));
    } catch {
      console.log(`✗ ${f}: not valid JSON — the status convention is broken for this subagent`);
      malformed++;
      continue;
    }
    const problems = [];
    if (!data.id) problems.push("missing id");
    if (!STATES.has(data.state)) problems.push(`bad state "${data.state}" (want running|done|blocked)`);
    const beat = Number(data.lastBeat) || statSync(p).mtimeMs;
    records.push({ f, id: data.id || f, state: data.state, beat, step: data.step, note: data.note, problems });
    if (problems.length) malformed++;
  }

  const now = nowArg ?? Math.max(...records.map((r) => r.beat), 0);
  const staleMs = staleMin * 60_000;

  let stuck = 0;
  for (const r of records) {
    const ageMin = Math.round(((now - r.beat) / 60_000) * 10) / 10;
    if (r.problems.length) {
      console.log(`✗ ${r.id}: malformed — ${r.problems.join("; ")}`);
      continue;
    }
    if (r.state === "running" && now - r.beat > staleMs) {
      console.log(`✗ ${r.id}: STUCK candidate — running but no heartbeat for ${ageMin} min (> ${staleMin}) · step: ${r.step || "?"}`);
      stuck++;
    } else if (r.state === "running") {
      console.log(`• ${r.id}: running (last beat ${ageMin} min ago) · step: ${r.step || "?"}`);
    } else if (r.state === "blocked") {
      console.log(`⚠ ${r.id}: blocked · ${r.note || "no reason given"}`);
    } else {
      console.log(`✓ ${r.id}: done`);
    }
  }

  console.log(`\nsubagent-status: ${records.length} tracked · ${stuck} stuck · ${malformed} malformed`);
  if (malformed > 0) process.exit(2);
  process.exit(stuck > 0 ? 1 : 0);
}

main();
