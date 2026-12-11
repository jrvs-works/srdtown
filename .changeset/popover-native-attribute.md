---
'@srdtown/ui': patch
---

`st-popover` finds the site's own button inside a native `st-button` even when the page never loads `st-button`'s code (it reads the `native` attribute).
