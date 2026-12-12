---
"srdtown": minor
"@srdtown/astro": patch
---

New package `srdtown`: the whole framework in one install, every `@srdtown` package as a subpath (`srdtown/ui/button`, `srdtown/worker/auth`; `srdtown` itself is `@srdtown/core`), with the `srdtown` command (`srdtown gates`, `srdtown rules`). `@srdtown/astro`'s `astro` peer is now optional, so a site without Astro that installs `srdtown` is not given Astro.
