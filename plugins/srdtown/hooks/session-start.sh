#!/bin/bash
# SessionStart: make a fresh checkout or container able to run the repo.
#
#   * Installs dependencies (`bun install --frozen-lockfile`, which never
#     rewrites bun.lock) when node_modules is empty or bun.lock changed since
#     the last install.
#   * Says so when the Bun on PATH is not the one the repo pins
#     (`packageManager` or `.bun-version`). It does not download Bun: a repo
#     that needs that ships its own session-start.sh, which this one defers to.
#   * NEVER fails the session: every problem prints a note and exits 0.

# shellcheck source=lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
srdtown_off session-start && exit 0

cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}" || exit 0
[ -f package.json ] || exit 0

note() { echo "[srdtown] $*"; }

if ! command -v bun >/dev/null 2>&1; then
  note "Bun is not on PATH; install it (https://bun.sh) before running this repo's scripts."
  exit 0
fi

WANT="$(sed -n 's/.*"packageManager": *"bun@\([^"+]*\)[^"]*".*/\1/p' package.json 2>/dev/null | head -1)"
[ -n "$WANT" ] || WANT="$(tr -d '[:space:]v' 2>/dev/null <.bun-version)"
HAVE="$(bun --version 2>/dev/null)"
if [ -n "$WANT" ] && [ "$HAVE" != "$WANT" ]; then
  note "Bun $HAVE is on PATH; this repo pins $WANT. If bun.lock will not read, install $WANT."
fi

[ -f bun.lock ] || [ -f bun.lockb ] || exit 0
LOCK=bun.lock
[ -f "$LOCK" ] || LOCK=bun.lockb
STAMP=node_modules/.srdtown-lockhash
LOCKHASH="$({ sha256sum "$LOCK" 2>/dev/null || shasum -a 256 "$LOCK" 2>/dev/null; } | cut -d' ' -f1)"
if [ ! -d node_modules ] || [ -z "$(ls -A node_modules 2>/dev/null | head -1)" ] ||
  [ "$(cat "$STAMP" 2>/dev/null)" != "$LOCKHASH" ]; then
  note "installing dependencies (frozen lockfile)..."
  LOG="$(mktemp)"
  if bun install --frozen-lockfile >"$LOG" 2>&1; then
    mkdir -p node_modules && echo "$LOCKHASH" >"$STAMP"
    note "dependencies installed."
  else
    note "bun install --frozen-lockfile FAILED. Last lines:"
    tail -15 "$LOG" | sed 's/^/[srdtown]   /'
  fi
  rm -f "$LOG"
fi

exit 0
