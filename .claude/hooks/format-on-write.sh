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
  */node_modules/*|*/dist/*|*/sqlite/migrations/*|*/supabase/migrations/*|*/.expo/*)
    exit 0
    ;;
esac

# Determine project root to find prettier
# IMPORTANT: jade-api check MUST come before jade/ check because
# jade-api paths contain "/jade/" as a substring (e.g., .../jade/jade-api/src/foo.ts)
PROJECT_DIR="$CLAUDE_PROJECT_DIR"

if [[ "$FILE_PATH" == *"/jade-api/"* ]]; then
  PRETTIER_DIR="$PROJECT_DIR/jade-api"
elif [[ "$FILE_PATH" == *"/jade-db/"* ]]; then
  PRETTIER_DIR="$PROJECT_DIR/jade-db"
elif [[ "$FILE_PATH" == *"/jade/"* ]]; then
  PRETTIER_DIR="$PROJECT_DIR/jade"
else
  # File is in the root — try jade/ as default
  PRETTIER_DIR="$PROJECT_DIR/jade"
fi

# Run prettier (suppress errors — formatting is best-effort)
if [ -f "$PRETTIER_DIR/node_modules/.bin/prettier" ]; then
  "$PRETTIER_DIR/node_modules/.bin/prettier" --write "$FILE_PATH" >/dev/null 2>&1 || true
fi

exit 0
