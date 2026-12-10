# @srdtown/ui

## 0.2.0

### Minor Changes

- [#12](https://github.com/jrvs-works/srdtown/pull/12) [`3fcf551`](https://github.com/jrvs-works/srdtown/commit/3fcf5519308f0b0bf7bf9a7c8b1c9384b72b58ac) Thanks [@alxjrvs](https://github.com/alxjrvs)! - First release of `@srdtown/ui`: the SRD sites' shared UI as Lit web components (layout, controls, dialogs and toasts, states, entity card, stat block, citation chip, search, prose, account menu, install prompt, offline banner, and a footer with the JRVS.works stamp), themed per site through `--st-*` role tokens, with React, Vue and Astro wrappers, Svelte types, server rendering, and the Sage theme for srd.town.

### Patch Changes

- [#14](https://github.com/jrvs-works/srdtown/pull/14) [`fce8cb3`](https://github.com/jrvs-works/srdtown/commit/fce8cb3815a45045d7b645a60ad1daa26e0856a2) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-tab-panel` no longer throws when it upgrades before the `st-tabs` around it, as it can on an Astro page that loads each element's script separately.
- Updated dependencies [[`e706539`](https://github.com/jrvs-works/srdtown/commit/e706539bf7f2d86b21491202d0a4f96edfa3c8ce)]:
  - @srdtown/core@0.2.0
