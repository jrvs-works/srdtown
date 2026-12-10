---
'@srdtown/astro': minor
---

Add `@srdtown/astro`, the Astro integration for SRD sites: `srdtown({ game })` serves `/api/info.json`, `llms.txt` and the site's own files (its dataset API), draws link previews, writes the sitemap, checks and sets redirects, and refuses a broken build (no styled home page, dead same-site links, UUID links, pages without a title). `@srdtown/astro/Head.astro` and `@srdtown/astro/head` write a page's head tags.
