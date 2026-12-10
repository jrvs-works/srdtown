---
'@srdtown/ui': minor
---

`st-button` gains `native`: the site's own `<button>` or `<a>` goes in its slot and stays in the page, so its semantics, forms, handlers and test queries are the browser's, and it works before script. `@srdtown/ui/button.css` gives it the kit's look by `variant` and `size` at zero specificity, so a site that keeps its own button classes keeps its look.
