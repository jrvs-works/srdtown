# AGENTS.md

For every coding agent. Instructions only: history is in git.

## What this is

A Bun workspace that publishes the SrdTown kit as `@srdtown/*` npm packages, one per folder in `packages/`, all on one version (changesets `fixed` group).

## Never

- Never add game text, art, rules or any content from a private rules repo (`su-rules`, `dh-rules`). This repo is public; tests use invented games only.
- Never run `npm publish` or `bun publish`. Publishing goes only through `scripts/publish.ts` in the Release workflow.
- Never import another package's `src/` or `dist/`; import its published entry (`@srdtown/core`). Biome enforces this.
- RANDSUM never depends on SrdTown. SrdTown may depend on `@randsum/*`; sites reach Discord through `@srdtown/bot`, never `@randsum/discord` directly.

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

## Merging

Squash-merge only, conventional-commit titles with a scope (`feat(core):`, `ci:`). `main` needs `CI Success`.
