---
'@srdtown/ui': minor
---

`st-button` gains `native`: the site's own `<button>` or `<a>` goes in its slot and stays in the page, so its semantics, forms, handlers and test queries are the browser's, and it works before script. The kit lays it out (as if it stood in the page) and gives it the kit's look by `variant` and `size`; the site's own rules for the element win, so a site keeps its current button styles by keeping its classes.
