# SRD.town agent plugin

The shared Claude Code layer for JRVS.works repos (SalvageUnion.io, Duality Town, Kith, Vellum, jrvs.works, SRD.town, RANDSUM). Each repo enables it and keeps its own skills, agents and hooks beside it.

## What you get

| Kind | Name | What it does |
| --- | --- | --- |
| Subagent | `rules-lookup` | Finds what a game's private rules text says, with book and page, through the site's `bun run rules:find` |
| Subagent | `gate-fixer` | Turns the repo's red check green by fixing code, never the check |
| Subagent | `design-reviewer` | Screenshots a page and reviews it against the repo's written design rules and the `--st-*` role contract |
| Skill | `open-pr` | Title, body, the review stamp (`bun review-stamp stamp pass`) and opening the PR, locally or from a cloud session |
| Skill | `stack` | Slicing dependent work into a stack of small reviewed PRs, and restacking after a merge |
| Skill | `site-ops` | Worker secrets through 1Password on stdin, Discord sign-in, service bindings, and probes that verify a site without signing in |
| Hook | `session-start` | Installs dependencies with a frozen lockfile when `node_modules` is missing or `bun.lock` changed; notes a Bun version mismatch |
| Hook | `guard-generated` | Blocks hand edits to lockfiles, `node_modules`, `dist`, `*.generated.*` and other generated files |
| Hook | `typecheck` | Runs the repo's `bun run typecheck` after a TypeScript edit and reports failures (turn it off where typecheck needs a build first) |

## Enable it in a repo

For yourself, in any repo:

```
/plugin install srdtown --marketplace jrvs-works/srdtown
```

On a Claude Code older than 2.1.275: `/plugin marketplace add jrvs-works/srdtown`, then `/plugin install srdtown@srdtown`.

For everyone working in a repo, add to the repo's `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "srdtown": { "source": { "source": "github", "repo": "jrvs-works/srdtown" } }
  },
  "enabledPlugins": { "srdtown@srdtown": true }
}
```

[`base-settings.json`](base-settings.json) is the full baseline: those two keys plus the shared permissions (allow Bun, git and gh; ask before deploys, publish scripts, secrets, deletes, discarding changes, pushing to main, force-with-lease, repo settings and PATCH or PUT calls; deny npm, yarn, pnpm, `bun publish` and force pushes). Copy what the repo lacks.

## Tune it per repo

- **A repo's own hook wins.** Each hook stands aside when the repo has `.claude/hooks/<same-name>.sh`.
- **Turn hooks off** with `SRDTOWN_HOOKS_OFF` in the repo's settings `env` (`"typecheck"`, `"typecheck guard-generated"` or `"all"`).
- **More generated files:** list shell patterns in `.claude/generated-paths`, one per line, matched against `/<path in the repo>` (`*` crosses `/`); a leading `!` exempts a path the defaults would block.

## What it runs and sends

The hooks run `bun`, `git`, `jq` (or Bun when jq is missing) and `sha256sum` on your machine, in the repo. Nothing in the plugin makes a network call of its own; `bun install` fetches packages from the registry the repo configures.

MIT.
