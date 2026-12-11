# @srdtown/rules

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

- [#22](https://github.com/jrvs-works/srdtown/pull/22) [`964b92a`](https://github.com/jrvs-works/srdtown/commit/964b92a00a952ad73f6099a9ef420927740c6c47) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `srdtown-gates` and `srdtown-rules` stop quietly when their output is piped into a reader that closes early (`| head`), instead of crashing with EPIPE; the exit code is still the run's own.

## 0.3.0

No changes in this release.

## 0.2.0

### Minor Changes

- [#9](https://github.com/jrvs-works/srdtown/pull/9) [`505c57a`](https://github.com/jrvs-works/srdtown/commit/505c57a408fba8f9b7a9c4641240aac33f0ac619) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Add `@srdtown/rules/fidelity`: the rules-fidelity check from SalvageUnion.io, made game-neutral. `collectProse` gathers a dataset's strings with their citations; `verifyProse` compares each with the books (tiered exact search near the cited page, then a token alignment whose differences are filed as layout artefacts, the site's named deviations, or drift); `lockFromResults` and `runLockGate` keep the lock of verdicts that CI checks without the books. Data hashes match SalvageUnion.io's lock; a site re-runs the comparison once on adoption, since the near-miss rules are stricter about numbers and page breaks.

- [#4](https://github.com/jrvs-works/srdtown/pull/4) [`2847dce`](https://github.com/jrvs-works/srdtown/commit/2847dce129a071077591f69b67dd2e0aae6f5f6c) Thanks [@alxjrvs](https://github.com/alxjrvs)! - First release of `@srdtown/rules`: the rules extractor (`pdftotext`, flow and raw layers with page markers), the extract finder, page splitting, typographic folding, and term search that cites `Book p.N`, with the `srdtown-rules` CLI.
