# @srdtown/astro

The Astro integration for an SRD site. One line in `astro.config` wires what every SRD site otherwise writes by hand, from the site's own game config, data and drawer. No game text lives here.

```ts
// astro.config.ts
import srdtown from '@srdtown/astro'
import { defineConfig } from 'astro/config'
import { game } from './src/game' // defineGame() from @srdtown/core

export default defineConfig({
  integrations: [
    srdtown({
      game,
      info: { api: { version: 1, path: '/api/v1' } },
      llms: { title: 'Lantern Hollow', summary: 'An invented game.', sections: [] },
      files: () => apiFiles(), // [path, body] pairs: the dataset API, say
      previews: { list: () => previews(), render: preview => drawPng(preview) },
      redirects: { '/old-spells/': '/spells/' },
      sitemap: { exclude: ['/search', '/embed/*'] },
      refuse: { head: { require: ['title', 'description', 'canonical', 'og:image'] } }
    })
  ]
})
```

A site that serves no `/api/info.json` (`info: false`) may pass `game: { name, site }` in place of the whole config.

What it does:

- **Files beside the pages.** `/api/info.json` (from the game config, through `@srdtown/api`), `/llms.txt`, and every `[path, body]` that `files` yields are written into the build and answered by the dev server. A path listed twice, one that would replace a page or a `public/` file, or one that would hide an exact server route refuses the build. `/api/info.json` is meant to be read from other origins: the dev server sends it CORS-open, and in production the host adds the header (a `_headers` line on Cloudflare: `/api/info.json` then `  Access-Control-Allow-Origin: *`).
- **Link previews.** `previews.list()` names each image's path and what it shows; `previews.render()` draws it (Satori and resvg, say). The build draws them a few at a time (`concurrency`, default 8); the dev server draws one on request.
- **Sitemap.** Astro's own (`@astrojs/sitemap`, so don't add it again), keeping out `/404`, `/500`, `/offline`, the routes in `exclude` (exact, or a prefix ending `/*`), and anything with a file extension. `lastmod` and `customSitemaps` pass through. `sitemap: false` writes none.
  Pages a server answers (an app's public pages) get their own urlset from `@srdtown/astro/urlset` (`urlsetXml`, pure, for a Worker), in the build's shape, listed through `customSitemaps`.
- **Redirects.** Merged into Astro's `redirects`, after a check: a source is a path, a destination is a path or an http(s) URL, none goes to itself or to another redirect (a chain), and, after the build, each one on the site lands on a page it serves. Redirects already in `astro.config` are checked with them.
- **Build refusals.** After the build, over the HTML that would deploy: the home page exists and is styled (`home: { script: true }` also wants a module script), every page has the head fields in `head.require` (default a title; `head.ignore` skips route prefixes), every same-site `href`, `src`, `srcset` and `poster` URL reaches a built file, a redirect (Astro's, or a line of a `_redirects` file in the build), an on-demand route or a prefix in `deadLinks.allow`, and no link names a UUID where a slug belongs. A site whose server has a catch-all route (a Worker's miss handler), or an app shell that answers every path under its root, passes `deadLinks.onDemand`: a function that says which paths the server really answers, used in place of the on-demand routes' patterns. `refuse.ignore` names route prefixes whose pages no check reads (pages a script moves to another host, whose links reach that host's files); links to them are still checked, and the sitemap still lists them unless `sitemap.exclude` names them too. Each is on by default; turn one off with `false`, or all with `refuse: false`. A refused build throws `BuildRefusal` with every problem found.
- **Site.** Astro's `site` defaults to the game config's `site`; a different one logs a warning.
- **A hand-kept llms.txt.** A tool's docs, say (`game: { name, site }`, `info: false`): `llms` takes the site's hand-kept file as text, and `llms: { text, pages: 'Documentation Pages' }` lists every URL the sitemap lists after it, in the sitemap's order, one a line (the build only; the dev server serves the text alone; it needs the sitemap). Where another integration also writes `/llms.txt` (starlight-page-actions does, when it has a `baseUrl`), pass `replaces: ['/llms.txt']`: the integration writes it again after every other integration has run, wherever srdtown() is listed. Without that the build refuses the clash, whichever writes first, and a page or a `public/` file is never replaced. With Starlight, list srdtown() before starlight(), or Starlight adds a sitemap of its own.

## Page heads

`path` and `image` are paths as the browser asks for them, Astro's `base` included. `@srdtown/astro/Head.astro` writes a page's title, description, canonical address, Open Graph and Twitter tags; `@srdtown/astro/head` gives the same tags as data (`headTags`) and HTML (`renderHead`) for a React or other renderer.

```astro
---
import Head from '@srdtown/astro/Head.astro'
---
<head>
  <Head title="Lantern light" description="A spell." site={Astro.site!.origin} path={Astro.url.pathname} image="/og/spells/lantern-light.png" />
</head>
```

The checks are exported on their own too (`refusals`, `deadLinks`, `uuidLinks`, `homeProblems`, `headProblems`, `readBuild`, `redirectsFile`, `sitemapFilter`, `redirectProblems`), for a site that runs them from its own gates.

MIT. Part of [SRD.town](https://srd.town).
