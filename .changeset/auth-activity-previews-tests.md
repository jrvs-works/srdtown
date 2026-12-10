---
'@srdtown/worker': minor
---

`createAuth` gains three opt-ins a site turns on, each answered at its `AUTH_PATHS` default when the site's own paths name none:

- `activity`: a Discord Activity's frame signs in through `GET`/`POST activity`, its cookies partitioned, its POSTs counted as the site's own. It honours `claimWaiting` and the callback's race retry; a Discord failure mid-trade is reported and answered 401.
- `callbackOrigin` with `previewSuffix`: a preview build's round trip comes back through the one listed callback and is handed on, only to one DNS label followed by the site's own preview suffix.
- `testSignIn`: email-and-password test accounts, with `TEST_SIGN_IN_SQL`'s columns.

Every sign-in now opens its session first, then closes the one the browser's cookie named. `SessionAnswer` gains `person`, a test account's `Identity.discordId` is a `test:` stand-in, and `Account.discordId` may be `null` (a test account).
