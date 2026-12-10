#!/bin/bash
# PreToolUse for Edit, Write, MultiEdit and NotebookEdit: generated files are
# never hand-edited; their source changes and the generator runs. Exit 2
# blocks the edit and tells the model why.
#
# A hook rather than Edit deny rules: Claude Code applies those to the Bash
# sandbox too, so the generators themselves would fail to write.
#
# Blocked everywhere: bun.lock, node_modules/, dist/, *.tsbuildinfo,
# *.generated.*, *.gen.ts and wrangler's worker-configuration.d.ts.
# A repo adds its own in .claude/generated-paths, one shell pattern per line
# matched against "/<path in the repo>" (`*` crosses `/`, so `*/schemas/*`
# matches at any depth and `/schemas/*` only at the root), and exempts a path
# with a leading `!`. `#` starts a comment at the start of a line or after
# a space.

# shellcheck source=lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
srdtown_off guard-generated && exit 0

if ! FILE_PATH="$(srdtown_file_path)"; then
  echo '{"systemMessage":"srdtown guard-generated could not read this edit (it needs jq or bun on PATH), so generated files are not guarded."}'
  exit 0
fi
[ -n "$FILE_PATH" ] || exit 0

# The path inside the project, with one leading slash, so every pattern
# anchors on a segment of the repo and never on a directory above it (a
# checkout under ~/dist/ is not generated). Claude Code sends absolute paths;
# the root is the checkout that owns the file (a nested worktree is its own),
# both sides with symlinks resolved, and a path in no checkout is let through.
case "$FILE_PATH" in
  /*)
    ROOT="$(srdtown_root "$FILE_PATH")"
    # No checkout (or no git): fall back to the project itself.
    [ -n "$ROOT" ] || ROOT="$(srdtown_real "${CLAUDE_PROJECT_DIR:-/nonexistent}")"
    # Outside the project and any checkout: nobody's generated output.
    [ -n "$ROOT" ] && [ "$ROOT" != "/" ] || exit 0
    REAL="$(srdtown_real "$FILE_PATH")"
    case "$REAL" in
      "$ROOT"/*) P="${REAL#"$ROOT"}" ;;
      *) exit 0 ;;
    esac
    ;;
  *)
    ROOT="${CLAUDE_PROJECT_DIR:-}"
    P="/$FILE_PATH"
    ;;
esac

EXTRA="${ROOT:-${CLAUDE_PROJECT_DIR:-.}}/.claude/generated-paths"
BLOCK=()
if [ -f "$EXTRA" ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in
      "#"*) continue ;;
    esac
    line="${line%%[[:space:]]#*}"
    line="${line#"${line%%[![:space:]]*}"}"
    line="${line%"${line##*[![:space:]]}"}"
    [ -n "$line" ] || continue
    if [ "${line:0:1}" = "!" ]; then
      # shellcheck disable=SC2053
      [[ $P == ${line:1} ]] && exit 0
    else
      BLOCK+=("$line")
    fi
  done <"$EXTRA"
fi

case "$P" in
  */bun.lock | */bun.lockb)
    echo "$FILE_PATH is Bun's lockfile: change a package.json and run \`bun install\`." >&2
    exit 2
    ;;
  */node_modules/*)
    echo "$FILE_PATH is an installed dependency: change the repo, not node_modules." >&2
    exit 2
    ;;
  */dist/* | *.tsbuildinfo | *.generated.* | *.gen.ts | */worker-configuration.d.ts)
    echo "$FILE_PATH is generated: change its source, then run the script that writes it (AGENTS.md names it)." >&2
    exit 2
    ;;
esac

for pattern in "${BLOCK[@]}"; do
  # shellcheck disable=SC2053
  if [[ $P == $pattern ]]; then
    echo "$FILE_PATH is generated (.claude/generated-paths: $pattern): change its source, then run the script that writes it." >&2
    exit 2
  fi
done

exit 0
