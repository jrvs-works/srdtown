---
'@srdtown/ui': minor
---

`st-dialog` gains `native`: it drives the site's own `<dialog>` (in its slot, in the site's look) instead of drawing one. The site owns `open` and closes it by setting `open` to false; Escape, a press on the backdrop, a `method="dialog"` form and `close()` fire `st-close` for it to act on (a dialog the browser closes while `open` stays true comes back), and an Escape the page already handled with `preventDefault()` is left alone. It opens as a modal that locks the page's scroll and brings the page's `st-toaster` in front with it when that toaster stands straight in `<body>` (as `toast()` puts one; a toaster made while a modal is open is made in it), or with `contained` as a dialog over one part of the page that keeps Tab inside it and closes on a press outside. `alert` stops a backdrop press closing it. Focus starts on `initialFocus` (else the first thing Tab reaches, kit buttons included) and returns to `returnFocus` (else what had it before).
