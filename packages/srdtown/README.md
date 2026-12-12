# srdtown

SRD.town in one install: every `@srdtown` package, as a subpath of one package on one version.

```bash
bun add srdtown
```

| Import | Is |
| --- | --- |
| `srdtown` | `@srdtown/core` |
| `srdtown/api`, `srdtown/api/node` | `@srdtown/api` |
| `srdtown/astro`, `srdtown/astro/head`, `srdtown/astro/Head.astro` | `@srdtown/astro` |
| `srdtown/bot` | `@srdtown/bot` |
| `srdtown/gates`, `srdtown/gates/workers-builds` | `@srdtown/gates` |
| `srdtown/kith`, `srdtown/kith/openapi.json` | `@srdtown/kith` |
| `srdtown/rules`, `srdtown/rules/fidelity` | `@srdtown/rules` |
| `srdtown/ui/<element>`, `srdtown/ui/react/<element>`, `srdtown/ui/vue/…`, `srdtown/ui/astro/…`, `srdtown/ui/ssr`, `srdtown/ui/themes/sage.css` | `@srdtown/ui` |
| `srdtown/worker`, `srdtown/worker/auth`, `srdtown/worker/d1`, … | `@srdtown/worker` |

Each subpath re-exports its package, pinned to the same version, so a site that also installs one package on its own (say `@srdtown/ui`) still has one copy of it. A site that needs only one or two packages can install those instead.

Commands: `srdtown gates …` and `srdtown rules …`, also installed as `srdtown-gates` and `srdtown-rules`.

Astro, React, Vue, Svelte and `@lit-labs/ssr` are optional peers: install the ones your site uses.

MIT. Docs: [srd.town](https://srd.town).
