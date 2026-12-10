---
name: site-ops
description: Use when setting up, checking or rotating a JRVS.works site Worker's secrets or Discord sign-in (sites on @srdtown/worker), when sign-in answers 503, when a service binding or bot answers `unavailable`, or when checking a deployed site without signing in.
allowed-tools: Bash, Read
---

# Site operations

Failures on this path are **silent and misattributed**: a missing secret or
binding reads as an outage rather than a config gap. The commands are easy; the
traps are not. A repo with its own `site-ops` skill or runbook
(`docs/runbook.md`, `docs/ops/`) has the specifics: read it first, and let it
win where it differs.

## Secrets never touch argv or stdout

- Secrets live in 1Password, vault **JrvsWorks**, as
  `op://JrvsWorks/<product>-<item>` (`kith-*`, `susrd-*`, `duality-*`,
  `vellum-*`). CI reads them from the `jrvs-works-ci` 1Password Environment.
  Never put one in the repo, a PR, an issue or a log.
- **Pipe a secret in on stdin; never pass it as an argument**: a failing
  command can echo its whole command line.
  `op read op://JrvsWorks/<item>/<field> | bunx wrangler secret put NAME`
- **Check presence by name, never by value**: `bunx wrangler secret list`
  prints names only.

## Discord sign-in (`@srdtown/worker/auth`)

Two Worker secrets, from the Worker's own directory:

```bash
bunx wrangler secret put DISCORD_CLIENT_ID      # on stdin
bunx wrangler secret put DISCORD_CLIENT_SECRET  # on stdin
```

The Discord application lists `<origin>/auth/callback` as a redirect for every
origin that signs in. Without the pair, `/auth/sign-in` answers 503. Scope is
`identify` only; never ask for `guilds`.

**Rotating the client secret:** resetting it in the Discord portal invalidates
the old one at once, so have the `secret put` ready and run it straight after.
Check the copied value's length before writing: refusing beats writing garbage
into production auth.

## Service bindings

A site and its bot reach each other by service binding, with no shared secret.
The callee ships its entrypoint before the caller's binding deploys, or the
caller's deploy fails on a missing entrypoint. A binding that is missing at
runtime answers `unavailable`, which looks like an outage.

## Verify without signing in

```bash
curl -s -D - -o /dev/null https://<site>/auth/sign-in | grep -iE '^(HTTP|location)'
curl -s -o /dev/null -w '%{http_code}\n' https://<site>/auth/session
curl -s https://<site>/api/info.json
```

A **302** to `discord.com/oauth2/authorize` with this origin's
`/auth/callback` means the Discord pair is set; **503** means it is not. The
session endpoint answers **401** signed out. `/api/info.json` names the
deployed version and compat contract. Only a real sign-in proves the whole
round trip.

## Ask first

Deploys, `wrangler secret put` on production, D1 `--remote` writes, deletes
and rollbacks change production: confirm with the owner before running them
unless they asked for that exact step.

## Report

Which Worker you touched, which secrets you set (**names only, never
values**), and the literal status each probe returned. "Sign-in works" without
the probe output is not a verification.
