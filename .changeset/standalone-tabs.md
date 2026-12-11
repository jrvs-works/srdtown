---
'@srdtown/ui': minor
---

Written `st-tab`s with no `st-tab-panel` stand alone: the page shows its own regions, each tab keeps the `aria-controls` the page gave it, and the tabs keep selection, the tab order and the keyboard. The tabs no longer remove an `aria-controls` they did not set.
