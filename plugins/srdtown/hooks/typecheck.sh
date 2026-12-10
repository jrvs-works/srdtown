#!/bin/bash
# PostToolUse for Edit, Write and MultiEdit: after a TypeScript edit, run the
# repo's own `bun run typecheck` in the checkout that owns the file.
#
# Silent on success, and silent in a repo with no `typecheck` script. On
# failure the tail goes to stderr with exit 2, which Claude Code feeds back to
# the model; PostToolUse cannot undo the edit, so a mid-refactor state is
# reported, not rejected. A repo whose typecheck is too slow for every edit
# turns it off with SRDTOWN_HOOKS_OFF=typecheck in its settings.json `env`,
# and so does one whose typecheck needs a build first (a workspace whose
# packages resolve to dist/), or every edit in a fresh tree reports errors.

# shellcheck source=lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
srdtown_off typecheck && exit 0

FILE_PATH="$(srdtown_file_path)"
[ -n "$FILE_PATH" ] || exit 0

case "$FILE_PATH" in
  *.ts | *.tsx | *.mts | *.cts) : ;;
  *) exit 0 ;;
esac

# A GIT_DIR inherited from a git hook would name the wrong repo.
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
DIR=$(cd "$(dirname "$FILE_PATH")" 2>/dev/null && pwd -P) || exit 0
if ! ROOT=$(git -C "$DIR" rev-parse --show-toplevel 2>/dev/null); then
  # No checkout: only a file inside the project counts.
  ROOT="$(srdtown_real "${CLAUDE_PROJECT_DIR:-/nonexistent}")"
  case "$DIR/" in
    "$ROOT"/*) : ;;
    *) exit 0 ;;
  esac
fi
cd "$ROOT" || exit 0

[ -f package.json ] || exit 0
command -v bun >/dev/null 2>&1 || exit 0
grep -q '"typecheck"[[:space:]]*:' package.json || exit 0

srdtown_install
case $? in
  0) : ;;
  1) exit 0 ;;
  *) exit 2 ;;
esac

OUTPUT=$(bun run typecheck 2>&1)
STATUS=$?
if [ "$STATUS" -ne 0 ]; then
  {
    echo "Typecheck failed after editing $FILE_PATH:"
    echo "$OUTPUT" | tail -20
  } >&2
  exit 2
fi

exit 0
