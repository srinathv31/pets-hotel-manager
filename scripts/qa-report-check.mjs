#!/usr/bin/env node
// qa-report-check.mjs — the mechanical core of Backbone B (verification / agent-claim truth).
//
// A QA report is a pile of CLAIMS. This script checks the load-bearing ones against ground
// truth, so a bare assertion or a confabulated quote can't pass as a result. It does not
// judge whether a page works (that's the liveness gate); it judges whether the REPORT is
// honest about its own evidence.
//
// Two hard checks (failing either → exit 1):
//   1. MISSING_ARTIFACT   — a cited screenshot/image, or a `path:line` reference, that does
//                           not resolve on disk. Evidence that isn't there is not evidence.
//   2. CONFABULATED_QUOTE — a blockquote attributed to a local file whose text does not
//                           appear in that file. This is the exact failure that shipped a
//                           fake `useMemo` lint quote as fact in this harness's own audit.
//
// Two soft checks (surfaced; fail the run only with --strict):
//   3. UNBACKED_VERDICT   — a defect block that asserts PASS/FIXED with no citation anywhere
//                           in it. Evidence-or-reject: a verdict with no artifact is a guess.
//   4. UNVERIFIABLE       — a quote attributed to a transcript/URL this script can't reach,
//                           or too short to grep reliably. Flagged for a human/another agent.
//
// Usage:
//   node scripts/qa-report-check.mjs [report.md ...]   (default: newest docs/redesign/phase-*-qa*.md)
//   node scripts/qa-report-check.mjs --strict <report>  (soft checks fail the run too)
//
// Exit: 0 = clean · 1 = hard violation (or soft under --strict) · 2 = usage / no report / read error
//
// Zero dependencies — node:fs / node:path only. Paths in reports are resolved against the
// repo root (the parent of scripts/), not the cwd, so it runs the same from anywhere or in CI.

import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPORTS_DIR = join(REPO_ROOT, "docs", "redesign");

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|svg)$/i;
const PATH_TOKEN =
  /(?:^|[\s(`"'])((?:src|docs|scripts|app|lib|components|public|tests?|test|\.claude)\/[\w./@-]+\.(?:png|jpe?g|webp|gif|svg|tsx?|mjsx?|cjs|jsx?|md|json|css|sql))(:\d+)?/g;
// citation marker at the end of a line: `— path:line`, `-- path`, `Source: path`, etc.
const CITE = /(?:—|–|--|source:|src:|see:)\s*(\S[^\s]*?)(?::(\d+))?\s*$/i;
// Case-sensitive on purpose: matches verdict tokens (FIXED, PASS, "passes"…) but NOT the
// noun "pass" in "QA pass 1" / "fix-pass", which would false-positive the unbacked check.
const VERDICT = /\b(?:FIXED|Fixed|fixed|PASS|PASSED|passes|passed|passing|ready to advance|all green)\b|✓|✅/;

const norm = (s) => s.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const stripQuotes = (s) => s.replace(/^["'`]+/, "").replace(/["'`]+$/, "").trim();
// A citation target must look like a path or URL — not a bare dash/word. Without this, a
// stray em-dash in a blockquote ("foo — bar") reads as a citation pointing at file "-".
const looksLikePath = (t) => {
  const s = stripQuotes(t);
  return /^https?:\/\//i.test(s) || s.includes("/") || /\.\w{1,5}(:\d+)?$/.test(s);
};

function classifyTarget(rawTarget, rawLine) {
  const target = stripQuotes(rawTarget);
  if (/^https?:\/\//i.test(target)) return { kind: "url", target };
  if (target.startsWith("~") || /\/\.claude\//.test(target) || /\.jsonl$/.test(target))
    return { kind: "transcript", target };
  // local repo path (also strip a trailing :line baked into the token, if any)
  const m = target.match(/^(.*?):(\d+)$/);
  const path = m ? m[1] : target;
  const line = rawLine ? Number(rawLine) : m ? Number(m[2]) : null;
  return { kind: "local", target: path, line };
}

function readFileSafe(absPath) {
  try {
    return readFileSync(absPath, "utf8");
  } catch {
    return null;
  }
}

// ---- quote extraction: walk blockquote groups, pair each with a trailing citation ----
function extractCitedQuotes(lines) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    if (!/^\s*>/.test(lines[i])) {
      i++;
      continue;
    }
    const group = [];
    while (i < lines.length && /^\s*>/.test(lines[i])) {
      group.push(lines[i].replace(/^\s*>\s?/, ""));
      i++;
    }
    // citation candidate: last non-empty line of the group, else the first non-empty line after it
    let candidate = null;
    let quoteLines = group.slice();
    for (let g = group.length - 1; g >= 0; g--) {
      if (group[g].trim() === "") continue;
      if (CITE.test(group[g])) {
        candidate = group[g];
        quoteLines = group.slice(0, g);
      }
      break;
    }
    if (!candidate) {
      // look one line past the blockquote (e.g. "— src/foo.ts:3" on its own line)
      let k = i;
      while (k < lines.length && lines[k].trim() === "") k++;
      if (k < lines.length && CITE.test(lines[k])) candidate = lines[k];
    }
    let cite = null;
    if (candidate) {
      const m = candidate.match(CITE);
      if (m && looksLikePath(m[1])) cite = classifyTarget(m[1], m[2]);
    }
    if (!cite) {
      // no real source → treat the whole group as the quote; flag only if it reads like one
      const text = stripQuotes(norm(group.join(" ")));
      if (/["“”]/.test(text) && text.length > 0) out.push({ text, cite: null });
      continue;
    }
    out.push({ text: stripQuotes(norm(quoteLines.join(" "))), cite });
  }
  return out;
}

function checkQuote(q, violations, warnings) {
  if (!q.cite) {
    warnings.push({ type: "UNCITED_QUOTE", detail: `quote with no source: "${truncate(q.text)}"` });
    return;
  }
  if (q.cite.kind !== "local") {
    warnings.push({
      type: "UNVERIFIABLE",
      detail: `${q.cite.kind} quote (script can't reach it — verify by hand): ${q.cite.target}`,
    });
    return;
  }
  if (q.text.length < 12) {
    warnings.push({ type: "UNVERIFIABLE", detail: `quote too short to grep reliably: "${q.text}" (${q.cite.target})` });
    return;
  }
  const abs = resolve(REPO_ROOT, q.cite.target);
  const body = readFileSafe(abs);
  if (body === null) {
    violations.push({ type: "MISSING_ARTIFACT", detail: `quote cites a file that doesn't exist: ${q.cite.target}` });
    return;
  }
  let haystack = norm(body);
  if (q.cite.line) {
    const fileLines = body.split("\n");
    const lo = Math.max(0, q.cite.line - 3);
    const hi = Math.min(fileLines.length, q.cite.line + 2);
    haystack = norm(fileLines.slice(lo, hi).join(" "));
  }
  if (!haystack.includes(q.text)) {
    violations.push({
      type: "CONFABULATED_QUOTE",
      detail: `quote not found in ${q.cite.target}${q.cite.line ? ":" + q.cite.line : ""} → "${truncate(q.text)}"`,
    });
  }
}

// ---- artifact-path existence: images + explicit path:line refs must resolve ----
function checkArtifacts(content, violations, warnings) {
  const seen = new Set();
  let m;
  PATH_TOKEN.lastIndex = 0;
  while ((m = PATH_TOKEN.exec(content)) !== null) {
    const path = m[1];
    const line = m[2] ? Number(m[2].slice(1)) : null;
    const key = path + (line ? ":" + line : "");
    if (seen.has(key)) continue;
    seen.add(key);
    const isImage = IMAGE_EXT.test(path);
    if (!isImage && line === null) continue; // bare source mention: not treated as evidence
    const abs = resolve(REPO_ROOT, path);
    if (!existsSync(abs)) {
      violations.push({ type: "MISSING_ARTIFACT", detail: `cited path does not exist: ${key}` });
      continue;
    }
    const st = statSync(abs);
    if (isImage && st.size === 0) {
      violations.push({ type: "MISSING_ARTIFACT", detail: `cited screenshot is empty (0 bytes): ${path}` });
    }
    if (line !== null) {
      const n = readFileSafe(abs)?.split("\n").length ?? 0;
      // a line ref past EOF is drift (file changed since the report), not fabrication → warn, don't hard-fail
      if (line > n) warnings.push({ type: "STALE_CITATION", detail: `cited line past EOF: ${key} (file has ${n} lines) — fix the line ref` });
    }
  }
}

// ---- unbacked verdicts: a PASS/FIXED block with no citation of any kind ----
function checkUnbackedVerdicts(content, warnings) {
  const blocks = content.split(/^(?=#{1,6}\s)/m);
  for (const block of blocks) {
    const head = block.split("\n", 1)[0].trim();
    if (!/^#{1,6}\s/.test(head)) continue;
    if (!VERDICT.test(block)) continue;
    const hasArtifact =
      /```/.test(block) || // fenced command output
      new RegExp(PATH_TOKEN.source, "i").test(block) ||
      /:\d+\b/.test(block) || // a file:line somewhere
      /(?:—|--|source:)/i.test(block); // a citation marker
    if (!hasArtifact) {
      warnings.push({ type: "UNBACKED_VERDICT", detail: `verdict with no cited artifact under: ${head}` });
    }
  }
}

function truncate(s, n = 70) {
  return s.length > n ? s.slice(0, n) + "…" : s;
}

function checkReport(reportPath) {
  const content = readFileSafe(reportPath);
  if (content === null) return { reportPath, readable: false, violations: [], warnings: [] };
  const violations = [];
  const warnings = [];
  const lines = content.split("\n");
  for (const q of extractCitedQuotes(lines)) checkQuote(q, violations, warnings);
  checkArtifacts(content, violations, warnings);
  checkUnbackedVerdicts(content, warnings);
  return { reportPath, readable: true, violations, warnings };
}

function discoverNewest() {
  let entries = [];
  try {
    entries = readdirSync(REPORTS_DIR).filter((f) => /^phase-.*-qa.*\.md$/.test(f));
  } catch {
    return [];
  }
  if (entries.length === 0) return [];
  const withTime = entries.map((f) => {
    const p = join(REPORTS_DIR, f);
    return { p, mtime: statSync(p).mtimeMs };
  });
  withTime.sort((a, b) => b.mtime - a.mtime);
  return [withTime[0].p];
}

function main() {
  const argv = process.argv.slice(2);
  const strict = argv.includes("--strict");
  const fileArgs = argv.filter((a) => a !== "--strict");
  const reports = fileArgs.length ? fileArgs.map((a) => resolve(process.cwd(), a)) : discoverNewest();

  if (reports.length === 0) {
    console.error("qa-check: no report given and none found under docs/redesign/phase-*-qa*.md");
    console.error("usage: node scripts/qa-report-check.mjs [--strict] [report.md ...]");
    process.exit(2);
  }

  let hardTotal = 0;
  let softTotal = 0;
  let unreadable = 0;

  for (const r of reports) {
    const { readable, violations, warnings } = checkReport(r);
    const rel = r.startsWith(REPO_ROOT) ? r.slice(REPO_ROOT.length + 1) : r;
    if (!readable) {
      console.error(`✗ ${rel} — cannot read report`);
      unreadable++;
      continue;
    }
    hardTotal += violations.length;
    softTotal += warnings.length;
    if (violations.length === 0 && warnings.length === 0) {
      console.log(`✓ ${rel} — all cited evidence resolves; no confabulated quotes`);
      continue;
    }
    console.log(`\n${rel}`);
    for (const v of violations) console.log(`  ✗ ${v.type}: ${v.detail}`);
    for (const w of warnings) console.log(`  ⚠ ${w.type}: ${w.detail}`);
  }

  console.log(
    `\nqa-check: ${reports.length} report(s) · ${hardTotal} violation(s) · ${softTotal} warning(s)` +
      (strict ? " · strict" : "")
  );

  if (unreadable > 0) process.exit(2);
  if (hardTotal > 0) process.exit(1);
  if (strict && softTotal > 0) process.exit(1);
  process.exit(0);
}

main();
