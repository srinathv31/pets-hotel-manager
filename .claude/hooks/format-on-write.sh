#!/usr/bin/env bash
# Claude Code PostToolUse hook: auto-format files after Write/Edit.
# Runs Prettier on the changed file if it's a formattable type.
# Non-blocking; surfaces a note on stderr if prettier fails (instead of a silent swallow).

set -euo pipefail

# Read tool input from stdin (JSON with tool_input.file_path)
INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tool_input',{}).get('file_path',''))" 2>/dev/null || true)

if [ -z "$FILE_PATH" ] || [ ! -f "$FILE_PATH" ]; then
  exit 0
fi

# Only format known file types
case "$FILE_PATH" in
  *.ts | *.tsx | *.js | *.jsx | *.json | *.css | *.md) ;;
  *)
    exit 0
    ;;
esac

# Skip auto-generated files
case "$FILE_PATH" in
  */node_modules/* | */dist/* | */.next/* | */supabase/migrations/*)
    exit 0
    ;;
esac

PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(pwd)}"

# Run prettier (best-effort) — but surface a failure instead of swallowing it silently,
# so a broken/missing formatter is visible rather than a dead no-op. Still non-blocking.
if [ -x "$PROJECT_DIR/node_modules/.bin/prettier" ]; then
  if ! "$PROJECT_DIR/node_modules/.bin/prettier" --write "$FILE_PATH" >/dev/null 2>&1; then
    echo "format-on-write: prettier failed on $(basename "$FILE_PATH"); left unformatted" >&2
  fi
fi

exit 0
