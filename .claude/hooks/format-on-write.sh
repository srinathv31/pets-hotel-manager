#!/usr/bin/env bash
# Claude Code PostToolUse hook: auto-format files after Write/Edit
# Runs Prettier on the changed file if it's a formattable type.
# Non-blocking — exits 0 even on failure so Claude isn't interrupted.

set -euo pipefail

# Read tool input from stdin (JSON with tool_input.file_path)
INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tool_input',{}).get('file_path',''))" 2>/dev/null || true)

if [ -z "$FILE_PATH" ] || [ ! -f "$FILE_PATH" ]; then
  exit 0
fi

# Only format known file types
case "$FILE_PATH" in
  *.ts|*.tsx|*.js|*.jsx|*.json|*.css|*.md)
    ;;
  *)
    exit 0
    ;;
esac

# Skip auto-generated files
case "$FILE_PATH" in
  */node_modules/*|*/dist/*|*/.next/*|*/supabase/migrations/*)
    exit 0
    ;;
esac

PROJECT_DIR="$CLAUDE_PROJECT_DIR"

# Run prettier (suppress errors — formatting is best-effort)
if [ -f "$PROJECT_DIR/node_modules/.bin/prettier" ]; then
  "$PROJECT_DIR/node_modules/.bin/prettier" --write "$FILE_PATH" >/dev/null 2>&1 || true
fi

exit 0
