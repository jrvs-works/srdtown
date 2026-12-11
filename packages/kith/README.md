# @srdtown/kith

Kith's `/v1` API for other products: what [kith.town](https://kith.town) answers about a person's own games (their circles, campaigns, sessions, game days and date polls) and the writes a player makes (answer a session, take a seat, answer a poll).

- `openapi.json` (also `@srdtown/kith/openapi.json`): the contract, generated from the Worker's own route schemas, so it can't drift from what Kith serves.
- Types for every answer: `Me`, `Circle`, `Campaign`, `Session`, `GameDay`, `Poll`, `Listing` and the rest, plus `paths` and `components` for anything else, with `Answer<path, method>` and `Body<path, method>`.
- `kithClient(options)`: a typed client. Each method answers what the contract says or throws a `KithError` with the refusal's `status`, `code` and `message`. `baseUrl` defaults to `https://kith.town/api/v1`; a relative one (`/api/v1`) works only on a page, against its origin. Pass a service binding's `fetch` to call Kith from another Worker.

```ts
import { kithClient } from '@srdtown/kith'

const kith = kithClient({ baseUrl: '/api/v1' })
const { campaigns } = await kith.campaigns()
await kith.rsvp(sessionId, { intent: 'in', note: 'running late' })
```

Today `/v1` is signed in with kith.town's own cookie, so the client works from kith.town's pages. A service-binding door for the JRVS.works sites and a token door for everybody else follow.

MIT. Part of [SrdTown](https://srd.town).
