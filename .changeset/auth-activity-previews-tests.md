---
'@srdtown/worker': minor
---

`createAuth` gains three opt-ins a site turns on, each answered at its `AUTH_PATHS` default when the site's own paths name none:

- `activity`: a Discord Activity's frame signs in through `GET`/`POST activity`, its cookies partitioned, its POSTs counted as the site's own. It honours `claimWaiting` and the callback's race retry; a Discord failure mid-trade is reported and answered 401, an account it cannot save reported and answered 500 in JSON. Other methods there are a 405.
- `callbackOrigin` with `previewSuffix`: a preview build's round trip comes back through the one listed callback and is handed on, only to one DNS label followed by the site's own preview suffix.
- `testSignIn`: email-and-password test accounts, with `TEST_SIGN_IN_SQL`'s columns. A sign-up that loses a race for its email is a 409; from the Activity's frame its session cookie is partitioned.

Every sign-in now opens its session first, then closes the one the browser's cookie named. `SessionAnswer` gains `person`, a test account's `Identity.discordId` is a `test:` stand-in, and `Account.discordId` may be `null` (a test account).

Where a site's paths give two names the same path, the first listed now wins (it was the last), so a site's own paths win over an opt-in's default.

HEAD and OPTIONS on every auth path are left to the site, and a sign-in stands (reported) when the browser's earlier session cannot be closed.
