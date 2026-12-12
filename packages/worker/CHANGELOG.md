# @srdtown/worker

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

### Patch Changes

- [#61](https://github.com/jrvs-works/srdtown/pull/61) [`25cef94`](https://github.com/jrvs-works/srdtown/commit/25cef9474bef09a6204cdb69b8dd994bd440f56e) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `cspProblems` reads a `_headers` file's policies as a browser applies them. A policy that leaves a directive out restricts nothing there, so a path's extra `frame-ancestors`-only policy no longer counts as an unguarded `connect-src` or a blocked Web Analytics beacon, as long as the site-wide `/*` policy restricts `connect-src` (or the path's own does). A path that detaches the site-wide policy (`! Content-Security-Policy`) must guard reports itself. Comma-joined policies are read apart, and keywords such as `'self'` match in any case.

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

### Patch Changes

- [#48](https://github.com/jrvs-works/srdtown/pull/48) [`fe74c65`](https://github.com/jrvs-works/srdtown/commit/fe74c657bffc8ec859f0345c37f195f6e8fed24c) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `handleErrorReport` logs a browser error's headline as its message, so Workers Logs no longer shows its first stack frame in its place.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.1

No changes in this release.

## 0.7.0

### Minor Changes

- [#38](https://github.com/jrvs-works/srdtown/pull/38) [`dc5de29`](https://github.com/jrvs-works/srdtown/commit/dc5de298f695a454e30040931df6f1f09ab523e2) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `createAuth` gains three opt-ins a site turns on, each answered at its `AUTH_PATHS` default when the site's own paths name none:
  
  - `activity`: a Discord Activity's frame signs in through `GET`/`POST activity`, its cookies partitioned, its POSTs counted as the site's own. It honours `claimWaiting` and the callback's race retry; a Discord failure mid-trade is reported and answered 401, an account it cannot save reported and answered 500 in JSON. Other methods there are a 405.
  - `callbackOrigin` with `previewSuffix`: a preview build's round trip comes back through the one listed callback and is handed on, only to one DNS label followed by the site's own preview suffix.
  - `testSignIn`: email-and-password test accounts, with `TEST_SIGN_IN_SQL`'s columns. A sign-up that loses a race for its email is a 409; from the Activity's frame its session cookie is partitioned.
  
  Every sign-in now opens its session first, then closes the one the browser's cookie named. `SessionAnswer` gains `person`, a test account's `Identity.discordId` is a `test:` stand-in, and `Account.discordId` may be `null` (a test account).
  
  Where a site's paths give two names the same path, the first listed now wins (it was the last), so a site's own paths win over an opt-in's default.
  
  HEAD and OPTIONS on every auth path are left to the site, and a sign-in stands (reported) when the browser's earlier session cannot be closed.

### Patch Changes

- [#36](https://github.com/jrvs-works/srdtown/pull/36) [`a47b7f7`](https://github.com/jrvs-works/srdtown/commit/a47b7f7a66a362ef26c68e66c1ef5cd592f3fce2) Thanks [@alxjrvs](https://github.com/alxjrvs)! - The browser reporter drops Trusted Types violations from scripts the site does not serve (no source file, `blob:`, extensions, other origins).

## 0.6.1

### Patch Changes

- [#34](https://github.com/jrvs-works/srdtown/pull/34) [`d32cb4f`](https://github.com/jrvs-works/srdtown/commit/d32cb4f0b87d25c849ef5502542e88fe9310f6e1) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `bareUrls` (and so `handleErrorReport` and the browser reporter) reads each character a bounded number of times. A report full of `scheme://` runs with no query no longer costs time that grows with the square of its length.

## 0.6.0

No changes in this release.

## 0.5.0

No changes in this release.

## 0.4.1

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.0

### Minor Changes

- [#8](https://github.com/jrvs-works/srdtown/pull/8) [`53ce7e5`](https://github.com/jrvs-works/srdtown/commit/53ce7e551e196d3e075a37177533966f9d1e7aa6) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Adds `@srdtown/worker/backup`: backup files with an envelope per site and kind (`backupFormat`, `parseBackupText`, `backupFileName`), `planImport` to merge an import without duplicates, and read-only share links in D1 (`createShares`, `sharesSql`).

- [#6](https://github.com/jrvs-works/srdtown/pull/6) [`6b05986`](https://github.com/jrvs-works/srdtown/commit/6b0598656412ea993a08310cc049250d56486f59) Thanks [@alxjrvs](https://github.com/alxjrvs)! - First release of `@srdtown/worker`, the server half of an SRD site: Discord sign-in with accounts and sessions in D1 (`/auth`), D1 helpers, the sign-in tables and a `bun:sqlite` test harness (`/d1`, `/d1/testing`), and error reporting on Workers Issues for the Worker, the browser and a site's gate (`/errors`, `/errors/browser`, `/errors/check`). It replaces `@srdtown/observability`, which was never published.

- [#13](https://github.com/jrvs-works/srdtown/pull/13) [`d7ed36c`](https://github.com/jrvs-works/srdtown/commit/d7ed36c425167dea423854488d541af4dc00ec64) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Adds `@srdtown/worker/rooms`: live tables on Durable Objects (`RoomHub`, `acceptSocket`, `toRoom`, `readMessage`, presence), room storage migrations (`migrateRoom`, `storageSql`, and `testRoomSql` in `/d1/testing`), and whole-room dumps for backup and restore (`dumpRoom`, `loadRoom`).
