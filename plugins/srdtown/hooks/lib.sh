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
# stdin. Prints nothing when there is none or jq is missing.
srdtown_file_path() {
  command -v jq >/dev/null 2>&1 || return 0
  jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' 2>/dev/null
}

# srdtown_install: `bun install --frozen-lockfile` in the current directory
# when it has no node_modules (a worktree made mid-session has none). Prints
# the tail of a failure to stderr and returns 2.
srdtown_install() {
  [ -d node_modules ] && return 0
  [ -f package.json ] || return 0
  local output
  if ! output=$(bun install --frozen-lockfile 2>&1); then
    {
      echo "bun install --frozen-lockfile failed in $PWD:"
      echo "$output" | tail -10
    } >&2
    return 2
  fi
}
