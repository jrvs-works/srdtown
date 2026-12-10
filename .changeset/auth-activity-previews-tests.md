---
'@srdtown/worker': minor
---

`createAuth` gains three opt-ins a site turns on: `activity` (a Discord Activity's frame signs in through `GET`/`POST activity`, its cookies partitioned, its POSTs counted as the site's own), `callbackOrigin` with `previewHosts` (a preview build's round trip comes back through the one listed callback and is handed on), and `testSignIn` (email-and-password test accounts, with `TEST_SIGN_IN_SQL`'s columns). `SessionAnswer` gains `person`, and a test account's `Identity.discordId` is a `test:` stand-in. `Account.discordId` may be `null` (a test account).
