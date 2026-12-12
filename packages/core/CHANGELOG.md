# @srdtown/core

## 1.1.0

### Patch Changes

- [#125](https://github.com/jrvs-works/srdtown/pull/125) [`69c7013`](https://github.com/jrvs-works/srdtown/commit/69c701371d568a1350548a0dc5f4598f18acade2) Thanks [@alxjrvs](https://github.com/alxjrvs)! - The kit's name in the READMEs is now SRD.town. Package names stay `@srdtown/*`.

## 1.0.0

### Major Changes

- [#111](https://github.com/jrvs-works/srdtown/pull/111) [`0a96b77`](https://github.com/jrvs-works/srdtown/commit/0a96b77fdfa185fc998b4e854b66130f9eb2190b) Thanks [@alxjrvs](https://github.com/alxjrvs)! - SrdTown 1.0. The Stage 1 exit check passed: SalvageUnion.io and Duality Town run on the kit with builds identical to before it. From 1.0 on, the packages follow semver, so a breaking change needs a major version and sites can take minor and patch updates automatically. No code changes in this release.

## 0.31.2

No changes in this release.

## 0.31.1

No changes in this release.

## 0.31.0

No changes in this release.

## 0.30.0

No changes in this release.

## 0.29.1

No changes in this release.

## 0.29.0

No changes in this release.

## 0.28.0

No changes in this release.

## 0.27.0

No changes in this release.

## 0.26.0

No changes in this release.

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.0

### Minor Changes

- [#65](https://github.com/jrvs-works/srdtown/pull/65) [`b07e0b8`](https://github.com/jrvs-works/srdtown/commit/b07e0b8fc43ce298967072a2bc01caacaa17f1bf) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Derived share links: a Public flag's `Visibility` (`private`, `game`, `link`, from `visibilityOf`) and a link worked out from a thing's id and name (`sharePath('pilot', id, 'Rook Vance')` is `/p/pilot/rook-vance-0a1b2c3d4e5f`), read back with `parseShareSegment` and `segmentNames`. The model SalvageUnion.io's public sheets use, alongside the worker's token shares.

## 0.16.0

No changes in this release.

## 0.15.1

No changes in this release.

## 0.15.0

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.1

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.1

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.1

No changes in this release.

## 0.4.0

### Patch Changes

- [#22](https://github.com/jrvs-works/srdtown/pull/22) [`964b92a`](https://github.com/jrvs-works/srdtown/commit/964b92a00a952ad73f6099a9ef420927740c6c47) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `wordDiff` reads a changed phrase as one removal and one addition: a space kept between two changes no longer splits them into separate runs.

## 0.3.0

No changes in this release.

## 0.2.0

### Minor Changes

- [#10](https://github.com/jrvs-works/srdtown/pull/10) [`e706539`](https://github.com/jrvs-works/srdtown/commit/e706539bf7f2d86b21491202d0a4f96edfa3c8ce) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Add the dataset checks and editions to `@srdtown/core`. Checks report one `Diagnostic` shape: `findDuplicateIds`, `findSlugCollisions`, `findBrokenLinks`, `findSelfCitations`, `findDuplicateKeys` (keys written twice in a JSON file's text) and `validateCollections` (any Standard Schema: zod, valibot, arktype), with `selectChecks` for `--only=` and `formatDiagnostics`. Editions: snapshots of past editions (`snapshotOf`, `fromSnapshot`, `orderEditions`, `editionPairs`), entity and edition diffs (`diffEntity`, `diffCollection`, `diffEditions`, `wordDiff`), and the errata ledger (`parseErrataLedger`, `errataFor`, `brokenErrata`). No new dependencies.

## 0.1.0

### Minor Changes

- First release of `@srdtown/core`: source citations, slugs and entity paths, the `GameConfig` contract (books, editions, licence manifest) with `defineGame`, and the game registry.
