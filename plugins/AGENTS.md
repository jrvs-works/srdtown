# plugins/

The Claude Code plugins this repo publishes. The root `.claude-plugin/marketplace.json` lists them; today that is one, [`srdtown/`](./srdtown), the shared agent layer every JRVS.works repo enables (the unification plan's kit/agent). It is not an npm package and has no changeset.

- `srdtown/README.md` is what someone enabling the plugin reads. Maintainer notes live here, outside the plugin folder: a `CLAUDE.md` inside a plugin is not loaded and `claude plugin validate` warns on it.
- Everything in it is generic. A rule, path or script that belongs to one repo stays in that repo's `.claude/` or `AGENTS.md`; the plugin points at "the repo's `AGENTS.md`" instead of naming it. Never put game text or anything from a private rules repo here: this repo is public.
- `srdtown/.claude-plugin/plugin.json` sets `version`, and Claude Code keeps installed users on it until it changes, so every change under `srdtown/` bumps it (patch for fixes and wording, minor for a new agent, skill or hook). Keep the marketplace's `metadata.version` in step.
- Hooks are bash, source `hooks/lib.sh`, never fail a session (SessionStart exits 0), and stand aside when the repo has `.claude/hooks/<same-name>.sh` or `SRDTOWN_HOOKS_OFF` names them. Exit 2 is how a hook blocks an edit or reports a failure to the model.
- `srdtown/base-settings.json` is the baseline each repo's `.claude/settings.json` carries. A change to it is a change to every repo: open the matching PRs.
- `bun run test:plugin` (in `bun run check`) runs `scripts/plugin.test.ts` (kept outside the plugin folder so it never ships to people who install it): the manifests, every agent's and skill's front matter, and the hooks against throwaway repos. `claude plugin validate plugins/srdtown` checks the plugin as Claude Code loads it; run it locally when you change a manifest or `hooks.json`.
- Try the working tree without installing: `claude --plugin-dir plugins/srdtown`.
- This repo enables its own plugin in `.claude/settings.json` (the baseline, with the typecheck hook off: the packages' typecheck reads `dist/`, so it needs `bun run build` first).
