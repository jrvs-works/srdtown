---
'@srdtown/ui': patch
---

An Escape that hides an open `st-tooltip` is taken (`preventDefault`), so a dialog around it stays open.
A hover-opened `st-popover` inside an open dialog takes the Escape that closes it, so the dialog stays open.
