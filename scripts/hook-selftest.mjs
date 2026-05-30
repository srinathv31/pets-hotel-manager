#!/usr/bin/env node
// hook-selftest.mjs — mechanical guard #7: prove the static-analysis hooks actually fire and
// have teeth, so a dead/no-op hook can't masquerade as a working safety net.
//
// The failure it prevents: hooks copied from another repo (the "jade" lint/format hooks) that
// silently did nothing — every edit looked guarded, none was. A hook that always exits 0 on
// bad input is indistinguishable from a working one until you feed it something bad on purpose.
//
// For each hook it builds a KNOWN-BAD fixture and asserts the hook reacts:
//   - lint-check.sh   : given a .ts file ESLint itself flags, the hook must SURFACE the finding
//                       (block via exit≠0, or emit it as output). Silent exit 0 = DEAD.
//   - format-on-write.sh: given a badly-formatted file, the hook must actually reformat it on disk.
//
// Run it at session start (and in CI). Exit: 0 = all hooks alive · 1 = a hook is dead/toothless
// · 2 = setup error (hooks or eslint missing, or the lint fixture isn't flaggable).

import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const HOOKS = join(REPO_ROOT, ".claude", "hooks");
const LINT_HOOK = join(HOOKS, "lint-check.sh");
const FMT_HOOK = join(HOOKS, "format-on-write.sh");
const ESLINT = join(REPO_ROOT, "node_modules", ".bin", "eslint");
const TMP = join(REPO_ROOT, ".hook-selftest-tmp");

const env = { ...process.env, CLAUDE_PROJECT_DIR: REPO_ROOT };
const envelope = (filePath) => JSON.stringify({ tool_input: { file_path: filePath } });

function runHook(hookPath, filePath) {
  const r = spawnSync("bash", [hookPath], { input: envelope(filePath), encoding: "utf8", env, cwd: REPO_ROOT });
  return { status: r.status ?? 0, out: (r.stdout || "") + (r.stderr || "") };
}

function eslintFlags(filePath) {
  const r = spawnSync(ESLINT, ["--no-warn-ignored", "--format", "json", filePath], { encoding: "utf8", cwd: REPO_ROOT });
  try {
    const data = JSON.parse(r.stdout || "[]");
    return data.reduce((n, f) => n + (f.errorCount || 0) + (f.warningCount || 0), 0);
  } catch {
    return 0;
  }
}

function main() {
  // setup checks
  for (const [label, p] of [["lint-check.sh", LINT_HOOK], ["format-on-write.sh", FMT_HOOK]]) {
    if (!existsSync(p)) {
      console.error(`hook-selftest: missing hook ${label} at ${p}`);
      process.exit(2);
    }
  }
  if (!existsSync(ESLINT)) {
    console.error("hook-selftest: node_modules/.bin/eslint not found — run pnpm install");
    process.exit(2);
  }

  mkdirSync(TMP, { recursive: true });
  let dead = 0;
  try {
    // ---- lint hook ----
    const lintFixture = join(TMP, "lint-fixture.ts");
    // unused var + explicit any: at least one of these is flagged by the next/typescript config
    writeFileSync(lintFixture, "const unusedSelftestVar: any = 123;\nexport const ok = 1;\n");
    const flags = eslintFlags(lintFixture);
    if (flags === 0) {
      console.error("hook-selftest: SETUP — ESLint did not flag the bait fixture; cannot test the lint hook (config may have changed)");
      process.exit(2);
    }
    const lint = runHook(LINT_HOOK, lintFixture);
    const lintReacted = lint.status !== 0 || /eslint|unusedSelftestVar|no-unused-vars|no-explicit-any|warning|error/i.test(lint.out);
    if (lintReacted) {
      console.log(`✓ lint-check.sh is ALIVE — surfaced the planted issue (exit ${lint.status})`);
    } else {
      console.log("✗ lint-check.sh is DEAD — ESLint flags the fixture but the hook stayed silent (exit 0, no output)");
      dead++;
    }

    // ---- format hook ----
    const fmtFixture = join(TMP, "fmt-fixture.ts");
    const ugly = "export  const    x=1;export const   y    =   2;\n";
    writeFileSync(fmtFixture, ugly);
    runHook(FMT_HOOK, fmtFixture);
    const after = existsSync(fmtFixture) ? readFileSync(fmtFixture, "utf8") : ugly;
    if (after !== ugly) {
      console.log("✓ format-on-write.sh is ALIVE — reformatted the badly-formatted fixture");
    } else {
      console.log("✗ format-on-write.sh is DEAD — fixture was not reformatted (prettier missing or not running)");
      dead++;
    }
  } finally {
    rmSync(TMP, { recursive: true, force: true });
  }

  console.log(`\nhook-selftest: ${dead} dead hook(s)`);
  process.exit(dead > 0 ? 1 : 0);
}

main();
