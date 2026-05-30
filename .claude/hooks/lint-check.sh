#!/usr/bin/env bash
# Claude Code PostToolUse hook — ESLint gate after Write/Edit (Backbone B, guards #7/#8).
#
# Teeth (Balanced): real ERRORS block the agent (exit 2, fed back via stderr); WARNINGS are
# surfaced as additionalContext (visible to the agent, non-blocking). Scaffold is excluded at
# the eslint-config level (eslint.config.mjs globalIgnores), so anything reported here is REAL
# signal — never "scaffold/pre-existing noise". A silent exit 0 means the file is clean.
#
# This replaces a hook that ran ESLint, printed to stdout, and always exited 0 — whose output
# is invisible to the agent, so real findings vanished. scripts/hook-selftest.mjs fails if this
# hook ever regresses to that dead state.

set -uo pipefail

INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tool_input',{}).get('file_path',''))" 2>/dev/null || true)

[ -z "$FILE_PATH" ] && exit 0
[ -f "$FILE_PATH" ] || exit 0
case "$FILE_PATH" in
  *.ts | *.tsx) ;;
  *) exit 0 ;;
esac
case "$FILE_PATH" in
  */node_modules/* | */dist/* | */.next/*) exit 0 ;;
esac

PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(pwd)}"
ESLINT="$PROJECT_DIR/node_modules/.bin/eslint"
[ -x "$ESLINT" ] || exit 0 # eslint genuinely absent → nothing to gate

# NOTE: do NOT use `|| echo "[]"` here. ESLint exits non-zero whenever it finds problems
# (exit 1) — the exact case we care about — and `--format json` still prints a valid array on
# stdout. Appending "[]" on non-zero would corrupt that JSON and make the parser below silently
# bail (exit 0), i.e. a dead hook for every flagged file. Ignore the exit code; default to "[]"
# only when stdout is genuinely empty (e.g. a fatal eslint crash).
LINT_JSON=$("$ESLINT" --no-warn-ignored --format json "$FILE_PATH" 2>/dev/null)
[ -z "$LINT_JSON" ] && LINT_JSON="[]"

python3 - "$FILE_PATH" "$LINT_JSON" <<'PY'
import sys, json, os

file_path = sys.argv[1]
try:
    data = json.loads(sys.argv[2] or "[]")
except Exception:
    sys.exit(0)

errors = warnings = 0
lines = []
for result in data:
    errors += result.get("errorCount", 0)
    warnings += result.get("warningCount", 0)
    for m in result.get("messages", []):
        sev = "error" if m.get("severity") == 2 else "warning"
        rule = m.get("ruleId") or "?"
        lines.append(f"  {m.get('line','?')}:{m.get('column','?')}  {sev}  {m.get('message','').strip()}  ({rule})")

name = os.path.basename(file_path)
body = "\n".join(lines)

if errors > 0:
    # exit 2 → stderr is fed back to the agent; this blocks until the error is addressed
    sys.stderr.write(
        f"ESLint found {errors} error(s) in {name} — fix before continuing. "
        f"Scaffold is excluded at the config level, so these are real:\n{body}\n"
    )
    sys.exit(2)

if warnings > 0:
    # non-blocking but VISIBLE — additionalContext reaches the agent's next turn
    print(json.dumps({
        "hookSpecificOutput": {
            "hookEventName": "PostToolUse",
            "additionalContext": (
                f"ESLint reported {warnings} warning(s) in {name}. Scaffold is excluded at the "
                f"config level, so treat these as real signal, not noise:\n{body}"
            ),
        }
    }))
    sys.exit(0)

sys.exit(0)
PY
