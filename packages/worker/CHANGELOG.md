# @srdtown/worker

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
