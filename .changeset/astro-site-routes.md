---
'@srdtown/astro': minor
---

Build refusals read a `_redirects` file in the build as redirects (3xx rules only), and `refuse.deadLinks.onDemand` lets a site say which paths its server answers, for a catch-all miss route or an app shell checked against its route tree (`linkFacts` applies it for a site's own gates). `SiteFacts.onDemand` now takes any `{ test(path) }` matcher, and `SiteFacts.served` holds paths no site answer replaces. `game` may be only `{ name, site }` when `info: false`. `@srdtown/astro/urlset` writes a urlset for pages a server answers.
