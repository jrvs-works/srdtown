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
# matched against "/<path>" (`*` crosses `/`), and exempts a path with a
# leading `!`. `#` starts a comment.

# shellcheck source=lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
srdtown_off guard-generated && exit 0

FILE_PATH="$(srdtown_file_path)"
[ -n "$FILE_PATH" ] || exit 0

# One leading slash, absolute or repo-relative alike, so every pattern can
# anchor on a path segment.
P="/${FILE_PATH#/}"

EXTRA="${CLAUDE_PROJECT_DIR:-.}/.claude/generated-paths"
BLOCK=()
if [ -f "$EXTRA" ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%%#*}"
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
