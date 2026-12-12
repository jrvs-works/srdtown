# @srdtown/worker

The server half of an SRD site on Cloudflare Workers, one package with an entry per job. Import only the entries a site uses.

| Entry | What it is |
| --- | --- |
| `@srdtown/worker` | `json`, `errorJson`, `redirect`, `readCookie`, `setCookie`, `sameOrigin`, `sitePath`: answers every route gives the same way |
| `@srdtown/worker/auth` | `createAuth`: Discord sign-in (OAuth with PKCE, through arctic), accounts and sessions in D1, the session in an HttpOnly cookie. `identityOf(request)` tells every other route who is calling (`Identity`). Opt-ins: `activity` (a Discord Activity's frame signs in, cookies partitioned), `callbackOrigin` + `previewSuffix` (preview builds on the site's own domain sign in through the one listed callback), `testSignIn` (email-and-password test accounts, never in production) |
| `@srdtown/worker/backup` | Backup files (`backupFormat`: an envelope per site and kind, refused in words when it is the wrong kind or newer), `planImport` (merges without duplicates, renaming a taken id), and read-only share links in D1 (`createShares`, `sharesSql`) |
| `@srdtown/worker/d1` | `Sql`, `d1Sql`, `D1Like`, `parseJson`, and `SIGN_IN_SQL`, the `accounts` and `sessions` tables for a site's migrations (`TEST_SIGN_IN_SQL` adds the test seam's columns) |
| `@srdtown/worker/d1/testing` | `testDatabase()`: a site's database in memory on `bun:sqlite` with its migrations applied, behind both `Sql` and D1's statement API (`batch` is all or none). Bun only |
| `@srdtown/worker/errors` | `reportError`, and `handleErrorReport` for `/__errors`, where the browser posts. Workers Issues is the tracker, with no SDK |
| `@srdtown/worker/errors/browser` | `createBrowserObservability`: uncaught errors and rejections, `captureException`, browser noise dropped, a cap per page, and one reload when a deploy removes a chunk |
| `@srdtown/worker/errors/check` | Pure checks for a site's gate: `wranglerProblems`, `cspProblems`, `wiringProblems` |
| `@srdtown/worker/rooms` | Live tables on Durable Objects with WebSocket hibernation: `RoomHub` (each member's own view, removed members closed), `acceptSocket`, `toRoom` (the Worker names the member, never the browser), `readMessage`, presence, `migrateRoom` for room storage, and `dumpRoom`/`loadRoom` for backups that outlast the 30-day recovery |

```ts
import { createAuth } from '@srdtown/worker/auth'
import { d1Sql } from '@srdtown/worker/d1'
import { ERROR_REPORT_PATH, handleErrorReport } from '@srdtown/worker/errors'

const auth = createAuth({
  sql: d1Sql(env.SHARED),
  discord: env.DISCORD_CLIENT_ID
    ? { clientId: env.DISCORD_CLIENT_ID, clientSecret: env.DISCORD_CLIENT_SECRET }
    : undefined,
  cookiePrefix: 'dt',
  frontDoor: '/build/',
  removeAccount: async who => {
    await forgetCharacters(who.accountId)
    return null
  }
})
if (url.pathname === ERROR_REPORT_PATH)
  return handleErrorReport(request, { app: 'web', limiter: env.ERROR_REPORT_LIMIT })
const answer = await auth.handle(request)
const who = await auth.identityOf(request)
```

```ts
// in the page, after init and before anything lazy loads
import { createBrowserObservability, ERROR_REPORT_PATH } from '@srdtown/worker/errors/browser'
const observability = createBrowserObservability()
observability.init({ endpoint: ERROR_REPORT_PATH, release: import.meta.env.VITE_COMMIT_REF })
observability.installChunkRecovery()
```

Never logged: a page's query or hash (stripped from every URL in a report), what a player wrote, an address (the rate limiter's key only).

MIT. Part of [SRD.town](https://srd.town).
