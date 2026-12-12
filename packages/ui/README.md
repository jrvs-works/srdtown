# @srdtown/ui

The SRD sites' shared UI as Lit web components. Every site keeps its own look:
the elements read only the `--st-*` role tokens, and each site fills those from
its own theme. Lit first; React, Vue and Astro get thin wrappers, Svelte gets
types, and `@srdtown/ui/ssr` renders any of it on the server with Declarative
Shadow DOM (in Node, Bun or Deno: an Astro build, or a Node server). No game text lives here: the game fills every field.

## Use

```ts
import '@srdtown/ui/entity-card'           // defines <st-entity-card>
import { EntityCard } from '@srdtown/ui/react/entity-card'
import { EntityCard } from '@srdtown/ui/vue/entity-card'
import EntityCard from '@srdtown/ui/astro/entity-card'
import type {} from '@srdtown/ui/svelte'   // tag types for Svelte markup
```

One subpath per element (lodash style), no root entry, so a page bundles only
what it imports. Lit is a dependency; React, Vue, Svelte, Astro and
`@lit-labs/ssr` are optional peers. The Astro wrappers render on the server, so
an Astro site installs `@lit-labs/ssr` too.

## Elements

| Group | Elements |
| --- | --- |
| Layout | `st-page` (shell: header, main column, footer), `st-box`, `st-stack`, `st-cluster`, `st-grid` |
| Controls | `st-button`, `st-field`, `st-checkbox`, `st-radio-group` + `st-radio`, `st-switch`, `st-tabs` + `st-tab-panel` (+ `st-tab-list`, + `st-tab`), `st-segmented` (`multiple` for any number; no `options` to group the site's own pressed buttons), `st-theme-toggle` (+ `themeHeadScript()`), `st-tooltip` |
| Overlays | `st-dialog`, `st-confirm` (+ `confirmDialog()`), `st-popover`, `st-toaster` (+ `toast()`) |
| States | `st-state`: `empty`, `loading`, `not-found`, `offline`, `sign-in-unavailable`; `st-status` (a state in a word with a dot in its tone: `success`, `warning`, `danger`, `brand`) |
| Records | `st-data-table` (light DOM around the site's `<table>`; also `@srdtown/ui/data-table.css`; a header with `data-sort` of `text`, `number` or `date` sorts its column, a cell's `data-value` sorts in place of its text), `st-inbox-item` (one thing waiting on someone: status, source and time, a heading, a line of facts, its buttons), `st-month` (a month as a calendar; each day is a slot named by its ISO date) |
| Reference | `st-entity-card` (header-only row that expands), `st-stat-block`, `st-citation` ("SRD 2.0 p.12", or with `printings` a line of them: "Core p.12 // Errata p.3") |
| Search | `st-search` (combobox; `variant="hero"` for the landing box) |
| Prose | `st-prose` (light DOM; also `@srdtown/ui/prose.css`), `st-note` (errata, notes, warnings; `inline` for one line with a tag) |
| Account | `st-account-menu` (sign-in link, or the signed-in player's menu; `native` runs a menu of the site's own trigger and rows) |
| App | `st-install-prompt` (`native` keeps the site's own button as its child; `holdInstallOffer` takes an offer caught before it loads; hide `st-install-prompt[native]:not([available])` in the site's stylesheet, since the child shows until the element is defined), `st-offline-banner`, `st-backup-tools` (Import and Export all for a list kept in the browser; the site's own buttons in its `import` and `export` slots), `st-discord-reply` (a picture of the site's bot answering, in Discord's own colours) |
| Footer | `st-footer` with the `st-srdtown-stamp` and the `st-jrvs-works-stamp`; add `<randsum-rolls-by slot="stamps">` from `@randsum/ui` on a site that rolls dice (it comes first: Rolls by RANDSUM, SRD.town, then JRVS.works) |

`st-button` with `toggle` is a toggle button: it announces whether it is
`pressed`, and a pressed one is lit in the brand. The page sets `pressed` on
click. A link-style button takes
`rel` (with `noopener` added for a new tab). It is not a
form's default button: a browser presses only a native button on Enter, so a
form with more than one field keeps a hidden native `<button type="submit">`
(disabled with it) beside the kit's. `<st-button native>` wraps the site's own `<button>` or `<a>` instead of
drawing one: it stays in the page, so it is the form's default button, tests
find it by role and it works before script. Its look is the site's own rules,
or the kit's from `@srdtown/ui/button.css` (by `variant` and `size`, every
selector in `:where()`), so a site keeps its current button styles by keeping
its classes. `st-srdtown-stamp` and `st-jrvs-works-stamp` take `target` (and
`st-footer` passes its `stamp-target` on), for a screen a click must not leave.
`st-footer`'s `stamp` (`framed` or `open`) is the JRVS.works stamp's finish only;
the SRD.town stamp is always framed, takes `mark-only` for a narrow row, and is
the footer's `srdtown-stamp` part.

`st-field`, `st-checkbox` and `st-radio` take `native` the same way: the
site's own label and `<input>` (or `<textarea>`, `<select>`) go in the slot and
stay in the page, the host draws nothing and joins no form, and the browser
groups native radios by `name`. Their kit look is `@srdtown/ui/field.css` and
`@srdtown/ui/choice.css`, every selector in `:where()`. Drawn by the kit,
`st-radio`s sit in an `st-radio-group`, which is the radiogroup: it holds the
`value`, joins the form under its `name`, moves the choice with the arrow keys
and fires `change`.

Tabs drawn by `st-tabs` live in its shadow root, so a panel cannot name its
tab by id. Where a screen reader must follow that link (`aria-labelledby`,
`aria-controls`), write the tabs as `<st-tab>`s inside the `st-tab-list`, one
per panel in order: they stay in the page, and are server-rendered as tabs; once the
script runs, each tab and its panel name each other by id. Written tabs with
no `st-tab-panel` stand alone: the page shows its own regions (each tab's own
`aria-controls`), and `selected` and `st-change` count tabs.

Events are `st-*` (`st-change`, `st-select`, `st-close`, …), bubbling and
composed, except `st-toggle`, which stays on the element that opened or closed
so a card never hears a nested card. Form controls also fire `change`, take
part in the form around them under their `name`, and follow a disabled
fieldset.

## Theme

Set the role tokens on `:root` (or any element, for a section). Every role has
a neutral fallback, so an unthemed page still reads.

| Role | What it colours |
| --- | --- |
| `--st-ground`, `--st-raised`, `--st-sunken`, `--st-overlay` | page, panels, wells, dialog backdrop |
| `--st-line`, `--st-line-strong` | borders, input borders |
| `--st-ink`, `--st-ink-muted`, `--st-ink-subtle` | text, secondary text, hints |
| `--st-brand`, `--st-on-brand` | primary actions, links, selection |
| `--st-accent` | marks (errata) |
| `--st-danger`, `--st-on-danger`, `--st-success`, `--st-warning` | status |
| `--st-focus` | focus rings |
| `--st-font-body`, `--st-font-display`, `--st-font-mono` | type |
| `--st-radius`, `--st-radius-lg`, `--st-shadow`, `--st-texture` | shape, depth, ground pattern |
| `--st-text-*`, `--st-space-1`…`6`, `--st-tap`, `--st-motion` | scale (optional) |

`@srdtown/ui/themes/sage.css` is srd.town's theme (Sage, light and dark), and
an example of a full set.

MIT. Part of [SRD.town](https://srd.town).
