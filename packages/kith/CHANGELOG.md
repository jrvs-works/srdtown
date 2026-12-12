# @srdtown/kith

## 1.1.0

### Minor Changes

- [#126](https://github.com/jrvs-works/srdtown/pull/126) [`48604fd`](https://github.com/jrvs-works/srdtown/commit/48604fd53d53c57582bedbec5d277fdc178bc37e) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Adds Kith's inbox to the contract: `GET /me/inbox` (evenings on hold, people at the door, recaps due, stop signs and suggestions) and the answers it gives in place (`POST /sessions/{id}/gm-call`, `PUT /door/{id}`, `POST /sessions/{id}/recap`, `PUT /suggestions/{id}`). Agenda entries gain `circleId` and `role`.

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

### Minor Changes

- [#115](https://github.com/jrvs-works/srdtown/pull/115) [`7b486c6`](https://github.com/jrvs-works/srdtown/commit/7b486c67d052d4bbef8f486ec10c308bc4623bf6) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Kith runs campaigns only: the game-day routes (`/game-days`, `/game-days/{id}`, `/game-days/{id}/interest`, `/game-days/{id}/seat`) and the `GameDay` and `BoardHome` types are gone, a listing's and a home base's `kind` is only `campaign`, and sessions and agenda rows no longer carry `gameDayId`.

## 0.29.1

No changes in this release.

## 0.29.0

### Minor Changes

- [#105](https://github.com/jrvs-works/srdtown/pull/105) [`46c05a0`](https://github.com/jrvs-works/srdtown/commit/46c05a0d7b9a2a721f4cb09175decc97e7b93106) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `@srdtown/kith` is public: Kith's `/v1` contract (`openapi.json`), the types of every answer, and `kithClient`, a typed client that throws a `KithError` for every refusal.
