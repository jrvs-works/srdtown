# @srdtown/astro

## 1.1.0

### Patch Changes

- [#125](https://github.com/jrvs-works/srdtown/pull/125) [`69c7013`](https://github.com/jrvs-works/srdtown/commit/69c701371d568a1350548a0dc5f4598f18acade2) Thanks [@alxjrvs](https://github.com/alxjrvs)! - The kit's name in the READMEs is now SRD.town. Package names stay `@srdtown/*`.

- [#127](https://github.com/jrvs-works/srdtown/pull/127) [`0f7192d`](https://github.com/jrvs-works/srdtown/commit/0f7192dd4a8bd0dd64b7756266fb24aff777aa17) Thanks [@alxjrvs](https://github.com/alxjrvs)! - New package `srdtown`: the whole framework in one install, every `@srdtown` package as a subpath (`srdtown/ui/button`, `srdtown/worker/auth`; `srdtown` itself is `@srdtown/core`), with the `srdtown` command (`srdtown gates`, `srdtown rules`). `@srdtown/astro`'s `astro` peer is now optional, so a site without Astro that installs `srdtown` is not given Astro.
- Updated dependencies [[`69c7013`](https://github.com/jrvs-works/srdtown/commit/69c701371d568a1350548a0dc5f4598f18acade2)]:
  - @srdtown/api@1.1.0
  - @srdtown/core@1.1.0

## 1.0.0

### Major Changes

- [#111](https://github.com/jrvs-works/srdtown/pull/111) [`0a96b77`](https://github.com/jrvs-works/srdtown/commit/0a96b77fdfa185fc998b4e854b66130f9eb2190b) Thanks [@alxjrvs](https://github.com/alxjrvs)! - SrdTown 1.0. The Stage 1 exit check passed: SalvageUnion.io and Duality Town run on the kit with builds identical to before it. From 1.0 on, the packages follow semver, so a breaking change needs a major version and sites can take minor and patch updates automatically. No code changes in this release.

### Patch Changes

- Updated dependencies [[`0a96b77`](https://github.com/jrvs-works/srdtown/commit/0a96b77fdfa185fc998b4e854b66130f9eb2190b)]:
  - @srdtown/api@1.0.0
  - @srdtown/core@1.0.0

## 0.31.2

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.31.2
  - @srdtown/core@0.31.2

## 0.31.1

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.31.1
  - @srdtown/core@0.31.1

## 0.31.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.31.0
  - @srdtown/core@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.30.0
  - @srdtown/core@0.30.0

## 0.29.1

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.29.1
  - @srdtown/core@0.29.1

## 0.29.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.29.0
  - @srdtown/core@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.28.0
  - @srdtown/core@0.28.0

## 0.27.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.27.0
  - @srdtown/core@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.26.0
  - @srdtown/core@0.26.0

## 0.25.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.25.0
  - @srdtown/core@0.25.0

## 0.24.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.24.0
  - @srdtown/core@0.24.0

## 0.23.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.23.0
  - @srdtown/core@0.23.0

## 0.22.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.22.0
  - @srdtown/core@0.22.0

## 0.21.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.21.0
  - @srdtown/core@0.21.0

## 0.20.0

### Minor Changes

- [#71](https://github.com/jrvs-works/srdtown/pull/71) [`1e5499b`](https://github.com/jrvs-works/srdtown/commit/1e5499b45b75db62ac4ee3199c9fa7f8373e8a52) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `llms` also takes a hand-kept file's text, and `{ text, pages }` lists every URL the sitemap lists after it. `replaces: ['/llms.txt']` writes the integration's file again after every other integration has run, over one another writes (starlight-page-actions), never over a page or a `public/` file; without it, a clash is refused whichever writes first. `refuse.ignore` skips pages built for another host. `sitemapUrls(dir)` reads a built sitemap's URLs.

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.20.0
  - @srdtown/core@0.20.0

## 0.19.0

### Minor Changes

- [#69](https://github.com/jrvs-works/srdtown/pull/69) [`09e0f08`](https://github.com/jrvs-works/srdtown/commit/09e0f0801aa2034ee8539a8adc7fe5b2a694cc50) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Build refusals read a `_redirects` file in the build as redirects (3xx rules only), and `refuse.deadLinks.onDemand` lets a site say which paths its server answers, for a catch-all miss route or an app shell checked against its route tree (`linkFacts` applies it for a site's own gates). `SiteFacts.onDemand` now takes any `{ test(path) }` matcher, and `SiteFacts.served` holds paths no site answer replaces. `game` may be only `{ name, site }` when `info: false`. `@srdtown/astro/urlset` writes a urlset for pages a server answers.

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.19.0
  - @srdtown/core@0.19.0

## 0.18.0

### Patch Changes

- Updated dependencies [[`8d5c127`](https://github.com/jrvs-works/srdtown/commit/8d5c12741de6a2f1aee389aa578bfb7a813f1e58)]:
  - @srdtown/api@0.18.0
  - @srdtown/core@0.18.0

## 0.17.0

### Patch Changes

- Updated dependencies [[`b07e0b8`](https://github.com/jrvs-works/srdtown/commit/b07e0b8fc43ce298967072a2bc01caacaa17f1bf)]:
  - @srdtown/core@0.17.0
  - @srdtown/api@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.16.0
  - @srdtown/core@0.16.0

## 0.15.1

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.15.1
  - @srdtown/core@0.15.1

## 0.15.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.15.0
  - @srdtown/core@0.15.0

## 0.14.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.14.0
  - @srdtown/core@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.13.0
  - @srdtown/core@0.13.0

## 0.12.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.12.0
  - @srdtown/core@0.12.0

## 0.11.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.11.0
  - @srdtown/core@0.11.0

## 0.10.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.10.0
  - @srdtown/core@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.9.0
  - @srdtown/core@0.9.0

## 0.8.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.8.0
  - @srdtown/core@0.8.0

## 0.7.1

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.7.1
  - @srdtown/core@0.7.1

## 0.7.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.7.0
  - @srdtown/core@0.7.0

## 0.6.1

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.6.1
  - @srdtown/core@0.6.1

## 0.6.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.6.0
  - @srdtown/core@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.5.0
  - @srdtown/core@0.5.0

## 0.4.1

### Patch Changes

- Updated dependencies []:
  - @srdtown/api@0.4.1
  - @srdtown/core@0.4.1

## 0.4.0

### Minor Changes

- [#23](https://github.com/jrvs-works/srdtown/pull/23) [`367a7e1`](https://github.com/jrvs-works/srdtown/commit/367a7e1ba220a7953bc36c629aa44ea63732b0bd) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Add `@srdtown/astro`, the Astro integration for SRD sites: `srdtown({ game })` serves `/api/info.json`, `llms.txt` and the site's own files (its dataset API), draws link previews, writes the sitemap, checks and sets redirects, and refuses a broken build (no styled home page, dead same-site links, UUID links, pages without a title). `@srdtown/astro/Head.astro` and `@srdtown/astro/head` write a page's head tags.

### Patch Changes

- Updated dependencies [[`964b92a`](https://github.com/jrvs-works/srdtown/commit/964b92a00a952ad73f6099a9ef420927740c6c47)]:
  - @srdtown/core@0.4.0
  - @srdtown/api@0.4.0
