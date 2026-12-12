# @srdtown/ui

## 1.1.0

### Patch Changes

- [#125](https://github.com/jrvs-works/srdtown/pull/125) [`69c7013`](https://github.com/jrvs-works/srdtown/commit/69c701371d568a1350548a0dc5f4598f18acade2) Thanks [@alxjrvs](https://github.com/alxjrvs)! - The kit's name in the READMEs is now SRD.town. Package names stay `@srdtown/*`.
- Updated dependencies [[`69c7013`](https://github.com/jrvs-works/srdtown/commit/69c701371d568a1350548a0dc5f4598f18acade2)]:
  - @srdtown/core@1.1.0

## 1.0.0

### Major Changes

- [#111](https://github.com/jrvs-works/srdtown/pull/111) [`0a96b77`](https://github.com/jrvs-works/srdtown/commit/0a96b77fdfa185fc998b4e854b66130f9eb2190b) Thanks [@alxjrvs](https://github.com/alxjrvs)! - SrdTown 1.0. The Stage 1 exit check passed: SalvageUnion.io and Duality Town run on the kit with builds identical to before it. From 1.0 on, the packages follow semver, so a breaking change needs a major version and sites can take minor and patch updates automatically. No code changes in this release.

### Patch Changes

- Updated dependencies [[`0a96b77`](https://github.com/jrvs-works/srdtown/commit/0a96b77fdfa185fc998b4e854b66130f9eb2190b)]:
  - @srdtown/core@1.0.0

## 0.31.2

### Patch Changes

- [#122](https://github.com/jrvs-works/srdtown/pull/122) [`c99f064`](https://github.com/jrvs-works/srdtown/commit/c99f064dbe4e071e1aa39ca5fb148a73abeb1909) Thanks [@alxjrvs](https://github.com/alxjrvs)! - st-dialog's scroll lock locks the element(s) that hold the page's scroll and never makes a new scroll box, so `position: sticky` bars stay stuck behind a modal.
- Updated dependencies []:
  - @srdtown/core@0.31.2

## 0.31.1

### Patch Changes

- [#120](https://github.com/jrvs-works/srdtown/pull/120) [`147faeb`](https://github.com/jrvs-works/srdtown/commit/147faebd78da14365514aac15f2059bb25b640f0) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-toaster` lets its notices' clocks run again when the notice that held the keyboard focus is taken away (its Undo pressed, say): browsers often send no `focusout` for a node that leaves, which held every later notice for good.
- Updated dependencies []:
  - @srdtown/core@0.31.1

## 0.31.0

### Minor Changes

- [#117](https://github.com/jrvs-works/srdtown/pull/117) [`e32251d`](https://github.com/jrvs-works/srdtown/commit/e32251d0f66f10b2212d90c1cf685a77a7d927d9) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-dialog` gains `native`: it drives the site's own `<dialog>` (in its slot, in the site's look) instead of drawing one. The site owns `open` and closes it by setting `open` to false; Escape, a press on the backdrop, a `method="dialog"` form and `close()` fire `st-close` for it to act on (a dialog the browser closes itself stays closed until the site sets `open`), and an Escape the page already handled with `preventDefault()` is left alone. It opens as a modal that locks the page's scroll and brings the page's `st-toaster` in front with it when that toaster stands straight in `<body>` (as `toast()` puts one; a toaster made while a modal is open is made in it), or with `contained` as a dialog over one part of the page that keeps Tab inside it and closes on a press outside. `alert` stops a backdrop press closing it. Focus starts on `initialFocus` (else the dialog's `autofocus` element, else the first thing Tab reaches, kit buttons included) and returns to `returnFocus` (else what had it before).

### Patch Changes

- [#119](https://github.com/jrvs-works/srdtown/pull/119) [`d84bc53`](https://github.com/jrvs-works/srdtown/commit/d84bc5329985da1aede2111109f5944944fe72f2) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-toaster` holds its notices' clocks while the page is hidden (another tab, a minimised window), and gives each at least a second once the page shows again, so an Undo is still there when the reader comes back.
  
  A notice's `onAutoClose` therefore waits for the reader to come back: a site that commits work when an Undo times out should also commit on `pagehide`.

- [#117](https://github.com/jrvs-works/srdtown/pull/117) [`e32251d`](https://github.com/jrvs-works/srdtown/commit/e32251d0f66f10b2212d90c1cf685a77a7d927d9) Thanks [@alxjrvs](https://github.com/alxjrvs)! - An Escape that hides an open `st-tooltip` is taken (`preventDefault`), so a dialog around it stays open.
  A hover-opened `st-popover` inside an open dialog takes the Escape that closes it, so the dialog stays open.
- Updated dependencies []:
  - @srdtown/core@0.31.0

## 0.30.0

### Minor Changes

- [#115](https://github.com/jrvs-works/srdtown/pull/115) [`7b486c6`](https://github.com/jrvs-works/srdtown/commit/7b486c67d052d4bbef8f486ec10c308bc4623bf6) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Four elements for record-heavy pages such as a GM's dashboard. `st-status` is a state in a word with a dot in its tone (`success`, `warning`, `danger`, `brand`, or `neutral`), text rather than a pill. `st-data-table` wraps a site's own `<table>` in the light DOM (with `@srdtown/ui/data-table.css`), scrolls it sideways when it is wide, and sorts a column whose header has `data-sort` (`text`, `number` or `date`; a cell's `data-value` sorts in place of its text). `st-inbox-item` is one thing waiting on someone: its status, source and time, a heading, a line of facts and its buttons, which wrap under the words on a narrow screen. `st-month` is a month as a calendar, a week to a row, with a slot per day named by its ISO date (`monthWeeks()` gives the grid).

- [#112](https://github.com/jrvs-works/srdtown/pull/112) [`0e8239f`](https://github.com/jrvs-works/srdtown/commit/0e8239f863145489b9b952e7a6dff803c7a6e987) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-toaster` grows what a site's toasts need: a `position` (bottom-center, bottom-left, bottom-right, top-center), `icons` per tone (and the close mark), and per toast an `id` (a toast posted with a live id replaces it in place), a `description`, an `action` and a `cancel` button, `closable`, `icon`, `onDismiss` and `onAutoClose`. A message may be a node. A toast's timer waits while it is hovered or focused, and while the toaster is out of the page. `native` draws the toasts in the toaster's light DOM, for a site that styles them itself. `label` names the region, now a labelled polite live region rather than `role="status"` (which re-read the whole stack on each change). `dismissToast(id?)` and `activeToasts()` join `toast()`.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.30.0

## 0.29.1

### Patch Changes

- [#106](https://github.com/jrvs-works/srdtown/pull/106) [`3bacdce`](https://github.com/jrvs-works/srdtown/commit/3bacdcec89556d6aa1139800c4be928dd248f903) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-popover` finds the site's own button inside a native `st-button` even when the page never loads `st-button`'s code (it reads the `native` attribute).
- Updated dependencies []:
  - @srdtown/core@0.29.1

## 0.29.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.29.0

## 0.28.0

### Minor Changes

- [#100](https://github.com/jrvs-works/srdtown/pull/100) [`eb04a65`](https://github.com/jrvs-works/srdtown/commit/eb04a657cecda995f54d5c6627e0447155f8c8cc) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-account-menu` takes `native`: a menu of the site's own trigger (slot `trigger`) and rows (`role="menuitem"` children, `role="separator"` between groups), in the site's look. The element runs the menu-button pattern (open from the trigger by click, Enter, Space or the arrows; looping arrows, Home, End and typeahead between rows; the pointer highlights; Enter, Space or a click choose; a choice, Escape or a click outside close it, a choice or Escape returning focus to the trigger; Tab closes), marks the highlighted row `data-highlighted`, names the menu by `label`, sets `--st-menu-available-height` on the panel and fires `st-toggle`.

### Patch Changes

- [#101](https://github.com/jrvs-works/srdtown/pull/101) [`8432bda`](https://github.com/jrvs-works/srdtown/commit/8432bda752d91968f5219976d21e003cae401f50) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-popover` around a native `st-button` takes the site's own button inside it as its trigger, so `aria-expanded` lands on the control people use.
- Updated dependencies []:
  - @srdtown/core@0.28.0

## 0.27.0

### Minor Changes

- [#96](https://github.com/jrvs-works/srdtown/pull/96) [`f760da0`](https://github.com/jrvs-works/srdtown/commit/f760da08bb6d383d5dce91b89ff2f4fd1e6b1cb2) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-citation` takes `printings`: a line of citations, one per printing, which the site writes as children in slots `printing-1`, `printing-2`… (its own links or text). The element sets them on one line with a bold `separator` (default `//`) between two, breaking the line only there; server-rendered, it needs no script.

- [#98](https://github.com/jrvs-works/srdtown/pull/98) [`f22c037`](https://github.com/jrvs-works/srdtown/commit/f22c03779ccccdf6eec19ebb60169fee80f7b000) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Add `st-checkbox`, `st-radio` and `st-radio-group`, and `native` on `st-field`, `st-checkbox` and `st-radio` (the site's own label and input stay in the page), with `@srdtown/ui/field.css` and `@srdtown/ui/choice.css` for their kit look.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.27.0

## 0.26.0

### Minor Changes

- [#93](https://github.com/jrvs-works/srdtown/pull/93) [`e56b111`](https://github.com/jrvs-works/srdtown/commit/e56b11180b730f98a13df8d13815f751ca8f23f0) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-popover` opens its panel in the top layer, placed beside its trigger (so no card clips it), with `side` (`bottom`, `top`; it flips when there is no room), `align` (`start`, `center`, `end`), `offset`, `hover` (opens under the pointer; a click keeps it open) and `arrow`.

### Patch Changes

- [#97](https://github.com/jrvs-works/srdtown/pull/97) [`6dae347`](https://github.com/jrvs-works/srdtown/commit/6dae3477cd674a8ef3098d1ca39f21ae6c14d369) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-search`: the arrow keys go back to the field past either end of the list (no row highlighted, so Enter sends what is typed as `st-submit`) instead of wrapping round to the other end.

- [#91](https://github.com/jrvs-works/srdtown/pull/91) [`e6d81e7`](https://github.com/jrvs-works/srdtown/commit/e6d81e738ab1c4a6bebc20f3097dbeaf511bb00e) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-tabs` waits for its tabs and panels to be defined before it drives them (and leaves a row not yet upgraded to draw itself), so a page that loads the tab modules after drawing its tabs no longer throws (`tab.requestUpdate is not a function`) when the root upgrades first.
- Updated dependencies []:
  - @srdtown/core@0.26.0

## 0.25.0

### Minor Changes

- [#82](https://github.com/jrvs-works/srdtown/pull/82) [`18e88d6`](https://github.com/jrvs-works/srdtown/commit/18e88d65f1305db98d0d0b41a1d25417a4debcb7) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-install-prompt` takes `native`, which keeps the site's own button (its child) as the control, and exports `holdInstallOffer(event)` for a site that catches `beforeinstallprompt` itself before the module loads.

- [#87](https://github.com/jrvs-works/srdtown/pull/87) [`0a8aea8`](https://github.com/jrvs-works/srdtown/commit/0a8aea8059daa73e727dc7dbdb523eb7c414a389) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-search own` drives a field and result rows the site draws itself (combobox ARIA, arrow keys, Enter fires `st-option` and clicks the row). Enter that picks nothing, with something typed, now fires `st-submit` with the query (cancel it to keep the key); before, it did nothing. ArrowUp with nothing highlighted goes to the last suggestion (it went to the second-to-last). `st-state` with an empty `heading` draws none, for a site that titles the state itself, and draws no actions row without actions.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.25.0

## 0.24.0

### Minor Changes

- [#79](https://github.com/jrvs-works/srdtown/pull/79) [`0988ba8`](https://github.com/jrvs-works/srdtown/commit/0988ba82d59e57b33fa730b75b7e5d162a894c21) Thanks [@alxjrvs](https://github.com/alxjrvs)! - Written `st-tab`s with no `st-tab-panel` stand alone: the page shows its own regions, each tab keeps the `aria-controls` the page gave it, and the tabs keep selection, the tab order and the keyboard. The tabs no longer remove an `aria-controls` they did not set.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.24.0

## 0.23.0

### Minor Changes

- [#77](https://github.com/jrvs-works/srdtown/pull/77) [`6bc8d4f`](https://github.com/jrvs-works/srdtown/commit/6bc8d4fa324e4d4f276f608f311f30ef43ee6de6) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-segmented` holding a site's own buttons is itself the named group (`role="group"`, `aria-label` from `label`), so server-rendered markup that writes those attributes has its group before any script, and tests find it without reaching into a shadow root.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.23.0

## 0.22.0

### Minor Changes

- [#75](https://github.com/jrvs-works/srdtown/pull/75) [`8c83f18`](https://github.com/jrvs-works/srdtown/commit/8c83f185b1141d90a1bef19679f1c3821c3defd1) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-backup-tools` takes a site's own Import and Export all buttons in its `import` and `export` slots, so a site keeps its button look; the element wires them and hides the export slot while `count` is zero.
  
  `st-segmented` with no `options` is the named group (`role="group"`, `label`) around a site's own pressed buttons, which keep their state, handlers and look.
  
  `st-backup-tools`'s status line stays out of the layout until the first import says something.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.22.0

## 0.21.0

### Minor Changes

- [#73](https://github.com/jrvs-works/srdtown/pull/73) [`51234d6`](https://github.com/jrvs-works/srdtown/commit/51234d6345324fed4483aef8fd68af7a379a3e07) Thanks [@alxjrvs](https://github.com/alxjrvs)! - New pieces for the SRD sites: `st-segmented multiple` (any number of pressed options, `fill` and `wrap`), `st-tab` (tabs written in the page, so each tab and its panel name each other by id), `st-note inline` (one line with a tag, linked with `href`), `st-theme-toggle` with `themeHeadScript()`, `st-discord-reply` (a picture of a bot's reply) and `st-backup-tools` (Import and Export all).

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.19.0

## 0.18.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.18.0

## 0.17.0

### Patch Changes

- Updated dependencies [[`b07e0b8`](https://github.com/jrvs-works/srdtown/commit/b07e0b8fc43ce298967072a2bc01caacaa17f1bf)]:
  - @srdtown/core@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.16.0

## 0.15.1

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.15.1

## 0.15.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.15.0

## 0.14.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.14.0

## 0.13.0

### Minor Changes

- [#55](https://github.com/jrvs-works/srdtown/pull/55) [`208097f`](https://github.com/jrvs-works/srdtown/commit/208097feea5d3572e4af83fcb62434912dff1866) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-account-menu` fits a site's own sign-in: its sign-in words can be the site's markup in the `sign-in` slot, a cancelable `st-sign-out` event lets a site sign out with fetch and stay on the page, and the avatar, initial, name and sign-out button are parts (`::part(avatar)`, `initial`, `name`, `sign-out`).

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.13.0

## 0.12.0

### Minor Changes

- [#53](https://github.com/jrvs-works/srdtown/pull/53) [`c7a7505`](https://github.com/jrvs-works/srdtown/commit/c7a7505a2380e50d9c9802b9d55c52ae9456f4bb) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-button` gains `native`: the site's own `<button>` or `<a>` goes in its slot and stays in the page, so its semantics, forms, handlers and test queries are the browser's, and it works before script. `@srdtown/ui/button.css` gives it the kit's look by `variant` and `size` at zero specificity, so a site that keeps its own button classes keeps its look.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.12.0

## 0.11.0

### Minor Changes

- [#51](https://github.com/jrvs-works/srdtown/pull/51) [`a6e29ca`](https://github.com/jrvs-works/srdtown/commit/a6e29ca507d6c3c124e091400c27e7e240bb965d) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-search`'s highlighted suggestion is also the `active` part (`::part(active)`), so a site can style the row Enter opens in its own look.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.11.0

## 0.10.0

### Minor Changes

- [#50](https://github.com/jrvs-works/srdtown/pull/50) [`b7eeee0`](https://github.com/jrvs-works/srdtown/commit/b7eeee089cfcfa74cc428a85541e4c11db568f5b) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-search` gains `autoactive`: the first suggestion is highlighted as soon as there is one, so Enter goes there (a command palette). The highlighted suggestion scrolls into view as the arrows move it, and the kicker and the no-results line are parts (`::part(kicker)`, `::part(none)`).

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.10.0

## 0.9.0

### Minor Changes

- [#47](https://github.com/jrvs-works/srdtown/pull/47) [`9eb5979`](https://github.com/jrvs-works/srdtown/commit/9eb59793a32bd1e1a339711592a1a24327ee1786) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-tabs` finds its `st-tab-panel`s anywhere inside it, not only as children, and a new `st-tab-list` (`@srdtown/ui/tab-list`, with React, Vue and Astro `TabList`) draws the tab row wherever it sits inside the tabs, such as a page's header bar beside other controls.

- [#45](https://github.com/jrvs-works/srdtown/pull/45) [`037a66e`](https://github.com/jrvs-works/srdtown/commit/037a66e0bf35bb876100f6874c267642127c684a) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-tooltip` opens its bubble in the top layer (a manual popover) beside its content, so a card with `overflow: hidden` no longer clips it. It flips below when there is no room above, stays inside the viewport, opens after `delay` ms of hover (default 200) and at once on keyboard focus, and draws an arrow (`::part(arrow)`). It follows its content through scrolls while open. Before script runs (server-rendered) it still shows in place on hover and focus. `delay` is a property on every wrapper.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.9.0

## 0.8.0

### Minor Changes

- [#42](https://github.com/jrvs-works/srdtown/pull/42) [`291dae3`](https://github.com/jrvs-works/srdtown/commit/291dae3752952e3556494b16cce8015adc8bc77c) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-switch`'s `change` is cancelable: `preventDefault()` puts the switch back, so a page can wait for a save before showing the new state. A listener higher up that already called `preventDefault()` on a bubbling `change` now puts the switch back too. Its thumb is a part (`::part(thumb)`).

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.8.0

## 0.7.1

### Patch Changes

- [#39](https://github.com/jrvs-works/srdtown/pull/39) [`705ec6c`](https://github.com/jrvs-works/srdtown/commit/705ec6c7c91956e7f7d04ffa3afb9910d9a70f01) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-stat-block` names each label and value as parts (`stat-label`, `stat-value`), so a site keeps its own stat tiles (Duality Town's uppercase labels and display-face values) through `::part`.
- Updated dependencies []:
  - @srdtown/core@0.7.1

## 0.7.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.7.0

## 0.6.1

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.6.1

## 0.6.0

### Minor Changes

- [#32](https://github.com/jrvs-works/srdtown/pull/32) [`1236791`](https://github.com/jrvs-works/srdtown/commit/12367917706869e542964c86476de9247abad281) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-footer` puts the `stamps` slot before the JRVS.works stamp, so a site that rolls dice shows Rolls by RANDSUM first, then JRVS.works.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.5.0

## 0.4.1

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.4.1

## 0.4.0

### Minor Changes

- [#24](https://github.com/jrvs-works/srdtown/pull/24) [`74bdb3c`](https://github.com/jrvs-works/srdtown/commit/74bdb3ca389f49408f271a5875be42919841d5b6) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-button` gains `toggle` and `pressed` (a toggle button, announced and lit in the brand) and `rel` (with `noopener` kept for a new tab); `st-jrvs-works-stamp` gains `target`, and `st-footer` passes its `stamp-target` to it. Under `exactOptionalPropertyTypes`, the React wrappers' base props, and every prop of `Button`, `Footer` and `JrvsWorksStamp`, accept `undefined`. The README says an Astro site installs `@lit-labs/ssr`, and how to keep Enter submitting a form whose submit button is the kit's.

### Patch Changes

- Updated dependencies [[`964b92a`](https://github.com/jrvs-works/srdtown/commit/964b92a00a952ad73f6099a9ef420927740c6c47)]:
  - @srdtown/core@0.4.0

## 0.3.0

### Minor Changes

- [#18](https://github.com/jrvs-works/srdtown/pull/18) [`8aa56f7`](https://github.com/jrvs-works/srdtown/commit/8aa56f70245725499a27d7b24c2c9f79f3c71433) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-footer` puts its stamps at the end of the links' row (the note's, when there are no links), 1.5rem tall, so they add no height to the footer. An empty note adds no gap.

### Patch Changes

- Updated dependencies []:
  - @srdtown/core@0.3.0

## 0.2.0

### Minor Changes

- [#12](https://github.com/jrvs-works/srdtown/pull/12) [`3fcf551`](https://github.com/jrvs-works/srdtown/commit/3fcf5519308f0b0bf7bf9a7c8b1c9384b72b58ac) Thanks [@alxjrvs](https://github.com/alxjrvs)! - First release of `@srdtown/ui`: the SRD sites' shared UI as Lit web components (layout, controls, dialogs and toasts, states, entity card, stat block, citation chip, search, prose, account menu, install prompt, offline banner, and a footer with the JRVS.works stamp), themed per site through `--st-*` role tokens, with React, Vue and Astro wrappers, Svelte types, server rendering, and the Sage theme for srd.town.

### Patch Changes

- [#14](https://github.com/jrvs-works/srdtown/pull/14) [`fce8cb3`](https://github.com/jrvs-works/srdtown/commit/fce8cb3815a45045d7b645a60ad1daa26e0856a2) Thanks [@alxjrvs](https://github.com/alxjrvs)! - `st-tab-panel` no longer throws when it upgrades before the `st-tabs` around it, as it can on an Astro page that loads each element's script separately.
- Updated dependencies [[`e706539`](https://github.com/jrvs-works/srdtown/commit/e706539bf7f2d86b21491202d0a4f96edfa3c8ce)]:
  - @srdtown/core@0.2.0
