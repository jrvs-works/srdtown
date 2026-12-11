# @srdtown/api

An SRD site's public API, as file bodies and answers its framework serves. No game text lives here.

- `GET /api/info.json`: `apiInfo` (built from the site's `GameConfig`), `infoResponse` (CORS-open, cached a minute), and for the other side `readInfo`, `parseApiInfo` and `isCompatible`. `srdTown.compat` (`COMPAT_VERSION`) is the family's contract version: additive is minor, a removal is major, so Kith, Vellum and jrvs.works can refuse a mismatch instead of failing silently.
- The dataset API (`/api/v<N>/`): `datasetPath`, `datasetUrls`, `datasetManifest` (every collection with its item count, URLs and a SHA-256 of its data), `withSchemaId` (points a generated schema's `$id` at its URL and changes nothing else) and `jsonFile`.
- The dataset API (`/api/v<N>/`) also builds in one pass: `datasetManifestWith(input, sha256HexSync)`, with `sha256HexSync` from `@srdtown/api/node` (build time only, never a Worker). `datasetUrls('', …)` gives root-relative paths. `jsonFile` and `jsonResponse` take `{ indent, newline }`, so a site's published bytes do not move when it adopts them.
- `llmsTxt`: `/llms.txt` in the llmstxt.org shape.

```ts
import { apiInfo, INFO_PATH, infoResponse } from '@srdtown/api'

const info = apiInfo({ site: 'https://lantern.example', name: 'Lantern', game, api: { version: 1, path: '/api/v1' } })
if (url.pathname === INFO_PATH) return infoResponse(request, info)
```

The site's hosted connector endpoint (`/mcp`) will live here too.

MIT. Part of [SrdTown](https://srd.town).
