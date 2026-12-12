# AGENTS.md

For every coding agent. Instructions only: history is in git.

## What this is

A Bun workspace that publishes the SRD.town kit as `@srdtown/*` npm packages, one per folder in `packages/`, all on one version (changesets `fixed` group), plus `srdtown` (`packages/srdtown`), the framework package that re-exports every one of them as a subpath. Its exports are generated: after changing a package's exports, run `bun --filter srdtown exports`.

It also holds the apps built on the kit here: srd.town (`apps/site`, its showcase) and Kith (`apps/kith`, the campaign hub at kith.town, with its own Worker, D1, domain and deploy). Kith's rules are in `apps/kith/AGENTS.md`; it is not published, keeps vitest and its own style, and Biome skips it for now. Packages never import an app.

## Never

- Never add game text, art, rules or any content from a private rules repo (`su-rules`, `dh-rules`). This repo is public; tests use invented games only.
- Never run `npm publish` or `bun publish`. Publishing goes only through `scripts/publish.ts` in the Release workflow.
- Never import another package's `src/` or `dist/`; import its published entry (`@srdtown/core`). Biome enforces this.
- `@randsum/ui` extends `@srdtown/ui` (an optional peer of it), so `@srdtown/ui` (and `@srdtown/core` under it) never imports `@randsum/*`: dice parts (the roller, the Rolls by RANDSUM stamp) live in `@randsum/ui`. No other RANDSUM package depends on SRD.town. The other SRD.town packages may depend on `@randsum/*`; sites reach Discord through `@srdtown/bot`, never `@randsum/discord` directly.

## The agent plugin

`plugins/srdtown` is a Claude Code plugin, not a package: no changeset, and every change under it bumps its `plugin.json` version. `plugins/AGENTS.md` has the rules.

## Layout

- No needless scrolling (Jrvs): on every site a page scrolls only when its content demands it. A short page fits one screen with the footer at its foot, in the flow, never fixed. `<st-page>` is that shell (a screen-tall column whose main takes the spare height); a site that lays out its own page does the same.

## Build & validation

```bash
bun install
bun run check      # biome ci, build, typecheck (packages + scripts), tests
bun run changeset  # every change to a published package needs one
```

## Conventions

- Bun only. Biome formats and lints (no semicolons, single quotes, no trailing commas).
- Strict TypeScript with `isolatedDeclarations` and `exactOptionalPropertyTypes`: explicit return types on exports.
- ESM only: `dist/<entry>.js` plus `.d.ts`, built by bunup.
- Tests: `bun:test` in each package's `__tests__/`.
- A new package: copy `packages/core`'s `package.json`, `tsconfig.json`, `bunup.config.ts`, then add it to the README table.

## Before you push

Run `bun run check` (and, after it, `bun run kith:check` when `apps/kith`, the kit packages or the lockfile changed: it uses the packages `check` built), then `/code-review` in Claude Code until it passes, then `bun review-stamp stamp pass`. CI's Review check fails any commit without a passing stamp for its exact diff. Never stamp without the review.

## Merging

Squash-merge only, conventional-commit titles with a scope (`feat(core):`, `ci:`). `main` needs the shared checks from [jrvs-works/ci](https://github.com/jrvs-works/ci): Test, Audit and Review.
