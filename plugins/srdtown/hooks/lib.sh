#!/bin/bash
# Sourced by the plugin's hooks, never run on its own.
#
# srdtown_off <name>: true when this hook should stand aside, because
#   * the repo ships its own hook of the same name in .claude/hooks/ (the
#     repo's own always wins, so a repo can adopt the plugin before it retires
#     its copies), or
#   * SRDTOWN_HOOKS_OFF (a settings.json `env` value, space or comma separated)
#     names it, or says `all`.
srdtown_off() {
  local name="$1" dir="${CLAUDE_PROJECT_DIR:-}"
  if [ -n "$dir" ] && [ -e "$dir/.claude/hooks/$name.sh" ]; then
    return 0
  fi
  case " ${SRDTOWN_HOOKS_OFF//,/ } " in
    *" $name "* | *" all "*) return 0 ;;
  esac
  return 1
}

# srdtown_file_path: the file a tool call names, read from the hook's JSON on
# stdin. Prints nothing when there is none.
# Without jq it falls back to Bun, and says so on stderr when it has neither,
# so a guard that cannot read its input is never off in silence.
srdtown_file_path() {
  if command -v jq >/dev/null 2>&1; then
    jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' 2>/dev/null ||
      echo "[srdtown] could not read this hook's input, so it lets the edit through." >&2
  elif command -v bun >/dev/null 2>&1; then
    bun -e 'const i = JSON.parse(await Bun.stdin.text()).tool_input ?? {}; process.stdout.write(i.file_path ?? i.notebook_path ?? "")' 2>/dev/null ||
      echo "[srdtown] could not read this hook's input, so it lets the edit through." >&2
  else
    echo "[srdtown] neither jq nor bun is on PATH, so this hook cannot read the edit and lets it through." >&2
  fi
}

# srdtown_root <path>: the git checkout that owns <path> (its nearest existing
# directory, since a Write may create the file and its folders), else
# $CLAUDE_PROJECT_DIR. A worktree nested in the project is its own root.
srdtown_root() {
  local dir
  dir="$(dirname "$1")"
  while [ ! -d "$dir" ] && [ "$dir" != "/" ] && [ "$dir" != "." ]; do
    dir="$(dirname "$dir")"
  done
  (
    unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE
    git -C "$dir" rev-parse --show-toplevel 2>/dev/null
  ) || echo "${CLAUDE_PROJECT_DIR:-}"
}

# srdtown_install: `bun install --frozen-lockfile` in the current directory
# when it has no node_modules (a worktree made mid-session has none). Prints
# the tail of a failure to stderr and returns 2.
#
# A failed install is reported once per checkout: later calls return 1 without
# retrying (the caller skips its work) until node_modules appears.
srdtown_install() {
  [ -d node_modules ] && return 0
  [ -f package.json ] || return 0
  local marker output
  marker="${TMPDIR:-/tmp}/srdtown-install-failed-$(pwd -P | cksum | cut -d' ' -f1)"
  [ -e "$marker" ] && return 1
  if ! output=$(bun install --frozen-lockfile 2>&1); then
    touch "$marker"
    {
      echo "bun install --frozen-lockfile failed in $PWD (not retried this session; run it yourself):"
      echo "$output" | tail -10
    } >&2
    return 2
  fi
}
