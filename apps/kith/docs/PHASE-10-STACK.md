# Phase 10: the `/v1` service layer, as a stack

Phase 10 gives Kith one API, `src/api/v1/`, which every door reads and writes
through (the plan:
[Kith for power GMs](https://claude.ai/artifact/4d1rstRsEW9QXZA8A9h2ZS)). There are
three doors, and this phase builds the first:

- `kith.town/api/v1`, behind the sign-in cookie, for the site and the dashboard;
- the KithGateway service binding, for the sites (phase 12);
- `api.kith.town/v1`, with bearer tokens (phase 13).

Every door passes a viewer (a Discord id) to the same functions, and
`canSee`/`canAct` (`src/hub/visibility.ts`) decide what each person gets.

Users see no change in this phase. The gate is that the site's pages read through
`/v1` and look exactly as they do today.

## Rules

- Routes are `@hono/zod-openapi` routes. Each route's schema validates its request
  and describes its answer, and `/api/v1/openapi.json` is generated from those
  schemas.
- Every refusal has one shape: `{ error: { code, message } }`. The codes are
  `invalid` (400), `unauthenticated` (401), `forbidden` (403) and
  `not_found` (404). Somebody else's circle, table or session answers 404, the
  same as one that does not exist.
- `/v1` changes only by addition. Removing anything means `/v2`.
- Reads first. In v1 the only writes are the ones a player already makes with
  a button. Each write goes through the same function that button calls, so
  send-only messages, the veto rule and the audit log hold whoever calls.
- Kith returns people, time and words only. It returns no rules or game state.

## The slices

| Slice | What lands |
| --- | --- |
| `p10/1-skeleton` | `/api/v1` is mounted above the organiser gate, with the viewer read off the cookie, the error shape and `/openapi.json`. Adds `GET /me` (you, plus your circles with your role in each: `owner`, `organiser` or `member`) and `GET /circles/{id}`. |
| `p10/2-campaign-reads` | `GET /me/agenda`, `/campaigns` (yours), `/campaigns/{id}`, `/campaigns/{id}/roster`, `/campaigns/{id}/sessions` and `/sessions/{id}`. Each reuses the site's own function (`homeBase`, `agendaFor`, `listingFor`) instead of writing it again, reads as the viewer in that row's circle, and is parsed through its schema, so a hub type that grows can't leak a field. Public campaigns answer anybody, as the site does. A session's attendance is only for its table and its organisers. |
| `p10/3-day-and-poll-reads` | `GET /game-days`, `/game-days/{id}` and `/polls/{id}`. |
| `p10/4-player-writes` | `PUT /sessions/{id}/rsvp` (with an optional note), `/game-days/{id}/seat` and `/polls/{id}/response`. Each one goes through the lock its Discord button uses. They live in `src/api/v1/writes.ts` as outcomes rather than responses, and the site's `/api/hub` seat and answer routes now call the same functions. Every `/v1` write has to be JSON from this origin, the same guard the site's writes use. |
| `p10/5-site-views` | The site's views under `/v1`: `/session`, `/listings`, `/listings/{kind}/{id}`, `/tables/{kind}/{id}` and its pages, `/games`, `/copy`, `/homes`, `/homes/{slug}`, `/agenda`, and `/directory/campaigns` (the public list other sites read). They come from the same functions `/api/hub` uses, read as the home circle's viewer as the site always was. A test checks that, for a stranger, a player and an organiser, each answer equals the `/api/hub` answer field for field. The one exception is `vetoes`, which `/v1` never carries. |
| `p10/6-site-on-v1` | The site's remaining writes move under `/v1` (`src/api/v1/site-writes.ts`): `PUT /campaigns/{id}/signup`, `POST /{campaigns|game-days}/{id}/interest` (this origin's JSON, no sign-in), `PUT /sessions/{id}/title`, `POST /homes/{slug}/stop` and `/suggestions`, `PUT /homes/{slug}/character` and `POST /views` (always 204). `GET /agenda` takes `?scope=mine`. A write that saved answers 200 even when the caller may not read the row back: `PUT /sessions/{id}/rsvp` now answers `{ intent, session | null }` and `PUT /game-days/{id}/seat` `{ day | null }` (nothing but `web/` called them yet). A write judges visibility afresh in its row's own circle, so its answer can be wider than the site's home-circle read; the site reads again after a write rather than trusting it. A malformed body is checked before visibility, so it answers 400 where the hub answered 404. The hub's forming signup now calls the shared `signUpForming`. `web/` then reads and writes `/api/v1` only, and reads either error shape. `/api/hub` stays as an alias for one deploy, so pages already open keep working, and is then removed, its tests moving to `/v1`. The organiser console (`/api/*`) stays as it is until the dashboard replaces it (phase 11). |
| `p10/7-contract` | Adds `@srdtown/kith`: `openapi.json`, its generated types (`src/v1.generated.ts`, by openapi-typescript) and `kithClient`, a small typed client. The zod schemas stay in the Worker (a package never imports an app, and the package stays free of zod and Hono); `apps/kith/scripts/contract.ts` writes both files from the routes, and `bun run kith:check` runs it with `--check`, failing when they drift. A nullable named schema is `orNull(...)` (an `anyOf`), because `.nullable()` on one renders an `allOf` no null can match. It lands `private`, so the kit's release PRs carry on without it: a new package needs one manual npm publish by Jrvs (the tarball is in the project files, `kith/srdtown-kith-0.27.0.tgz`) and its trusted publisher set, then a follow-up drops `private` with a changeset (done: 0.27.0 published by hand 2026-12-11). |
