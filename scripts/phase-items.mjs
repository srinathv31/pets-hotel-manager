#!/usr/bin/env node
// phase-items.mjs — deterministic plan reader for ONE phase. Emits the phase's work-items as
// JSON: ids, done-state, declared deps, the file set each item creates/edits, a computed isUI
// flag, and — crucially — whether the open items are actually parallel-safe (pairwise-disjoint
// file sets), independent of what each brief CLAIMS.
//
// Why it exists: the execute-phase workflow used to ask a model to parse work-phases.md + the
// briefs and judge parallel-safety. That is exactly the kind of self-reported, drift-prone step
// the harness distrusts. This script makes the parallel/serial dispatch decision MECHANICAL:
// two items run concurrently only if their file sets genuinely do not intersect. It also flags
// the case where a brief DECLARES "parallel-safe: yes" but its files overlap a sibling's — a
// ground-truth contradiction the workflow then resolves by serializing.
//
// Usage:
//   node scripts/phase-items.mjs P2
//   node scripts/phase-items.mjs --phases <work-phases.md> P2
// Output: JSON to stdout. Exit 0 = parsed · 2 = setup error (missing file / unknown phase).

import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REDESIGN = join(REPO_ROOT, "docs", "redesign");

function parseArgs(argv) {
  let phasesPath = join(REDESIGN, "work-phases.md");
  let phase = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--phases") phasesPath = resolve(process.cwd(), argv[++i]);
    else if (/^P\d+$/i.test(argv[i])) phase = argv[i].toUpperCase();
  }
  return { phasesPath, phase };
}

function fail(msg) {
  console.error(`phase-items: ${msg}`);
  process.exit(2);
}

// checklist: "- [x] W2.1 — ..." → {id, phase, done}
function parseChecklist(content) {
  const items = [];
  const re = /^\s*-\s*\[( |x|X)\]\s*(W(\d+)\.\d+)/gm;
  let m;
  while ((m = re.exec(content)) !== null) {
    items.push({ id: m[2], phase: "P" + m[3], done: m[1].toLowerCase() === "x" });
  }
  return items;
}

// phase table row → Mode (last cell): "| P2 | … | W2.1, … | parallel |"
function parseMode(content, phase) {
  for (const line of content.split("\n")) {
    if (!line.trim().startsWith("|")) continue;
    const cells = line.split("|").map((c) => c.trim());
    if (cells[0] === "") cells.shift();
    if (cells.length && cells[cells.length - 1] === "") cells.pop();
    if (cells[0] && cells[0].toUpperCase() === phase) {
      const last = (cells[cells.length - 1] || "").toLowerCase();
      const hit = last.match(/parallel|sequential|single/);
      if (hit) return hit[0];
    }
  }
  return null;
}

function readBrief(id) {
  const p = join(REDESIGN, `work-item-${id}.md`);
  return existsSync(p) ? readFileSync(p, "utf8") : null;
}

function parseDeps(body) {
  const m = body.match(/^\*\*Depends on:\*\*\s*(.+)$/m);
  if (!m || /^none$/i.test(m[1].trim())) return [];
  return (m[1].match(/W\d+\.\d+/g) || []).map((s) => s.toUpperCase());
}

function parseParallelClaim(body) {
  const m = body.match(/^\*\*Parallel-safe within phase:\*\*\s*(\w+)/im);
  return m ? /^yes$/i.test(m[1]) : null;
}

// the bullet list of backticked paths under "## Files this item creates / edits"
function parseFiles(body) {
  const start = body.search(/^##\s+Files this item creates\s*\/\s*edits\s*$/im);
  if (start === -1) return [];
  const rest = body.slice(start + 3); // skip the heading marker
  const next = rest.search(/^##\s+/m);
  const section = next === -1 ? rest : rest.slice(0, next);
  const files = [];
  const re = /^\s*-\s+`([^`]+)`/gm;
  let m;
  while ((m = re.exec(section)) !== null) files.push(m[1].trim());
  return files;
}

// route surfaces pnpm liveness can drive live under src/app as .tsx (route.ts handlers are not UI)
function isUIFiles(files) {
  return files.some((f) => /^src\/app\/.+\.tsx$/.test(f));
}

function overlaps(items) {
  const out = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const shared = items[i].files.filter((f) => items[j].files.includes(f));
      if (shared.length) out.push({ a: items[i].id, b: items[j].id, shared });
    }
  }
  return out;
}

function main() {
  const { phasesPath, phase } = parseArgs(process.argv.slice(2));
  if (!phase) fail("pass a phase id like P2");
  let content;
  try {
    content = readFileSync(phasesPath, "utf8");
  } catch {
    return fail(`cannot read ${phasesPath}`);
  }

  const phaseItems = parseChecklist(content).filter((i) => i.phase === phase);
  if (phaseItems.length === 0) return fail(`phase ${phase} has no items in the checklist`);

  const mode = parseMode(content, phase) || "single";
  const warnings = [];

  const items = phaseItems.map((it) => {
    const body = readBrief(it.id);
    if (body === null) {
      warnings.push(`brief work-item-${it.id}.md is missing`);
      return { id: it.id, done: it.done, dependsOn: [], parallelSafeClaim: null, isUI: false, files: [] };
    }
    const files = parseFiles(body);
    return {
      id: it.id,
      done: it.done,
      dependsOn: parseDeps(body),
      parallelSafeClaim: parseParallelClaim(body),
      isUI: isUIFiles(files),
      files,
    };
  });

  const open = items.filter((i) => !i.done);
  const ov = overlaps(open);
  // computed truth: parallelize only if the table says parallel AND open file sets are disjoint
  const parallelizable = mode === "parallel" && ov.length === 0 && open.length > 1;

  // confabulation check: a brief claims parallel-safe but its files actually overlap a sibling's
  for (const o of ov) {
    const a = items.find((i) => i.id === o.a);
    const b = items.find((i) => i.id === o.b);
    if (a?.parallelSafeClaim || b?.parallelSafeClaim) {
      warnings.push(`${o.a} and ${o.b} declare parallel-safe but share ${o.shared.join(", ")} — will serialize`);
    }
  }

  console.log(JSON.stringify({ phase, mode, parallelizable, items, overlaps: ov, warnings }, null, 2));
  process.exit(0);
}

main();
