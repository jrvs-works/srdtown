---
'@srdtown/core': minor
---

Add the dataset checks and editions to `@srdtown/core`. Checks report one `Diagnostic` shape: `findDuplicateIds`, `findSlugCollisions`, `findBrokenLinks`, `findSelfCitations`, `findDuplicateKeys` (keys written twice in a JSON file's text) and `validateCollections` (any Standard Schema: zod, valibot, arktype), with `selectChecks` for `--only=` and `formatDiagnostics`. Editions: snapshots of past editions (`snapshotOf`, `fromSnapshot`, `orderEditions`, `editionPairs`), entity and edition diffs (`diffEntity`, `diffCollection`, `diffEditions`, `wordDiff`), and the errata ledger (`parseErrataLedger`, `errataFor`, `brokenErrata`). No new dependencies.
