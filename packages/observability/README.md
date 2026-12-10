# @srdtown/observability

Error reporting for an SRD site on Cloudflare Workers, with no SDK: Workers Issues is the tracker. A Worker reports a handled error by logging it, and the browser posts its errors to the Worker, which logs them the same way.

- `@srdtown/observability`: `reportError` for the Worker, and `handleErrorReport` for the endpoint the browser posts to (`ERROR_REPORT_PATH`, `/__errors`), bounded by size, shape and an optional rate limiter.
- `@srdtown/observability/browser`: `createBrowserObservability`, which hears uncaught errors and rejections, sends caught ones with `captureException`, drops browser noise and extension errors, caps reports per page, and reloads once when a deploy removes a chunk (`installChunkRecovery`).
- `@srdtown/observability/check`: pure checks for a site's gate. `wranglerProblems` (Issues and source maps on), `cspProblems` (the CSP lets reports and Web Analytics out) and `wiringProblems` (every entry starts the reporter, and the Worker routes the report).

```ts
// worker
import { ERROR_REPORT_PATH, handleErrorReport } from '@srdtown/observability'
if (url.pathname === ERROR_REPORT_PATH) return handleErrorReport(request, { app: 'web', limiter: env.ERROR_REPORT_LIMIT })

// page
import { createBrowserObservability, ERROR_REPORT_PATH } from '@srdtown/observability/browser'
const observability = createBrowserObservability()
observability.init({ endpoint: ERROR_REPORT_PATH, release: import.meta.env.VITE_COMMIT_REF })
observability.installChunkRecovery() // after init, before anything lazy loads
```

Never logged: a page's query or hash, what a player wrote, an address (the rate limiter's key only).

MIT. Part of [SrdTown](https://srd.town).
