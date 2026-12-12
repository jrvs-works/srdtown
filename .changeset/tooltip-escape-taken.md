---
'@srdtown/ui': patch
---

An Escape that hides an open `st-tooltip` is taken (`preventDefault`), so a dialog around it stays open.
A hover-opened `st-popover` answers Escape first (listening while capturing) and takes it too.
