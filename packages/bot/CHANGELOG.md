# @srdtown/bot

## 1.1.0

No changes in this release.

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

### Minor Changes

- [#30](https://github.com/jrvs-works/srdtown/pull/30) [`b92afbe`](https://github.com/jrvs-works/srdtown/commit/b92afbed936b21cb583cfa3b2395c9f5d360722e) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `familyCredit()`, `ROLLS_BY_RANDSUM` and `JRVS_WORKS`: the one credit line every JRVS.works bot ends its cards on, so each bot keeps its own design and still reads as one family.

## 0.4.1

### Patch Changes

- [#28](https://github.com/jrvs-works/srdtown/pull/28) [`a6c01bb`](https://github.com/jrvs-works/srdtown/commit/a6c01bb79fe336eb027b867fa26813518f73027b) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `createTermFinder` finds names with their own punctuation (`Light & Flame`, `Warden: Ember-Born`, `Will-O'-Wisp`). A message may space the punctuation between a name's words differently (`Light&Flame`) or leave it out (`warden ember-born`), as before; hyphens and apostrophes inside a word stay as written; a name typed exactly as another is written finds that other one. The Unicode hyphens (U+2010, U+2011) read as a hyphen and the no-break spaces (U+00A0, U+202F) as a space. Punctuation the name does not have, en and em dashes included, still ends a name.

## 0.4.0

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.0

### Minor Changes

- [#5](https://github.com/jrvs-works/srdtown/pull/5) [`553d288`](https://github.com/jrvs-works/srdtown/commit/553d288126778f6863f1ec091bf99cb9fb5afae4) Thanks [@alxjrvs](https://github.com/alxjrvs)! - First release of `@srdtown/bot`, on `@randsum/discord` (re-exported whole, so sites never import it directly): component ids with retired actions and payload fields, the /bot page's command list and sample replies as generated modules, capped free-form dice on `@randsum/roller`, and a term finder for "Look up" message menus.
