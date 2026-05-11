#!/usr/bin/env bash
# Claude Code PostToolUse hook: lint feedback after Write/Edit
# Runs ESLint on .ts/.tsx files in jade/ and jade-api/, returns errors
# via additionalContext so Claude can self-correct on the next turn.

set -euo pipefail

# Read tool input from stdin
INPUT=$(cat)
FILE_PATH=$(echo "$INPUT" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tool_input',{}).get('file_path',''))" 2>/dev/null || true)

if [ -z "$FILE_PATH" ] || [ ! -f "$FILE_PATH" ]; then
  exit 0
fi

# Only lint TypeScript files
case "$FILE_PATH" in
  *.ts|*.tsx)
    ;;
  *)
    exit 0
    ;;
esac

# Skip node_modules etc
case "$FILE_PATH" in
  */node_modules/*|*/dist/*|*/.expo/*)
    exit 0
    ;;
esac

PROJECT_DIR="$CLAUDE_PROJECT_DIR"

# Determine which project's ESLint to use
# IMPORTANT: jade-api check MUST come before jade/ check (path substring issue)
LINT_DIR=""
if [[ "$FILE_PATH" == *"/jade-api/"* ]]; then
  LINT_DIR="$PROJECT_DIR/jade-api"
elif [[ "$FILE_PATH" == "$PROJECT_DIR/jade/"* ]]; then
  LINT_DIR="$PROJECT_DIR/jade"
fi

# Exit if file isn't in a lintable project
if [ -z "$LINT_DIR" ]; then
  exit 0
fi

# Run ESLint on the specific file
LINT_OUTPUT=$("$LINT_DIR/node_modules/.bin/eslint" --no-warn-ignored --format compact "$FILE_PATH" 2>&1 || true)

# If there are errors/warnings, output them as additionalContext
if [ -n "$LINT_OUTPUT" ] && echo "$LINT_OUTPUT" | grep -qE '(Error|Warning)' 2>/dev/null; then
  echo ""
  echo "ESLint issues found in $(basename "$FILE_PATH"):"
  echo "$LINT_OUTPUT"
fi

exit 0
