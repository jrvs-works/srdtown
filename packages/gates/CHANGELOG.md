# @srdtown/gates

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

No changes in this release.

## 0.16.0

No changes in this release.

## 0.15.1

No changes in this release.

## 0.15.0

### Minor Changes

- [#59](https://github.com/jrvs-works/srdtown/pull/59) [`aceabf7`](https://github.com/jrvs-works/srdtown/commit/aceabf74c402105ff6747d69707a77c2702d6644) Thanks [@alxjrvs](https://github.com/alxjrvs)! - A `first` check can say `blocks: false`, so its failure no longer skips the other checks: every check reports in one run when the files the rest read are still in place. A failing blocking `first` check now also skips the `first` checks after it (before, they still ran against what it failed to write).

## 0.14.0

### Minor Changes

- [#57](https://github.com/jrvs-works/srdtown/pull/57) [`f8ec4e3`](https://github.com/jrvs-works/srdtown/commit/f8ec4e353c7644843d1dcc52151cde7ad6b7fb25) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `@srdtown/gates/workers-builds`: the Workers Builds script every site repeats (branch and commit, deploy and Preview refusals, Preview names and uploads, the command table as a CLI).
  
  A gates config's `prepare` step runs once before any check, whatever is selected; in GitHub Actions a passing check's output now prints in a collapsed group too.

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

- [#11](https://github.com/jrvs-works/srdtown/pull/11) [`cf0c154`](https://github.com/jrvs-works/srdtown/commit/cf0c15433445ca5f05261fcbb2cca35631869e13) Thanks [@alxjrvs](https://github.com/alxjrvs)! - First release of `@srdtown/gates`: one registry for every check a site runs (`defineGates`, profiles, areas, parallel runs, a pass/fail table and the `srdtown-gates` CLI), scan floors, rule sets with written exemptions, and two hygiene gates: no tracked rules text, and Discord only through `@srdtown/bot`.
