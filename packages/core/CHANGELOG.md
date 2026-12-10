# @srdtown/core

## 0.3.0

No changes in this release.

## 0.2.0

### Minor Changes

- [#10](https://github.com/jrvs-works/srdtown/pull/10) [`e706539`](https://github.com/jrvs-works/srdtown/commit/e706539bf7f2d86b21491202d0a4f96edfa3c8ce) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Add the dataset checks and editions to `@srdtown/core`. Checks report one `Diagnostic` shape: `findDuplicateIds`, `findSlugCollisions`, `findBrokenLinks`, `findSelfCitations`, `findDuplicateKeys` (keys written twice in a JSON file's text) and `validateCollections` (any Standard Schema: zod, valibot, arktype), with `selectChecks` for `--only=` and `formatDiagnostics`. Editions: snapshots of past editions (`snapshotOf`, `fromSnapshot`, `orderEditions`, `editionPairs`), entity and edition diffs (`diffEntity`, `diffCollection`, `diffEditions`, `wordDiff`), and the errata ledger (`parseErrataLedger`, `errataFor`, `brokenErrata`). No new dependencies.

## 0.1.0

### Minor Changes

- First release of `@srdtown/core`: source citations, slugs and entity paths, the `GameConfig` contract (books, editions, licence manifest) with `defineGame`, and the game registry.
