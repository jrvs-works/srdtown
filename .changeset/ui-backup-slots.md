---
'@srdtown/ui': minor
---

`st-backup-tools` takes a site's own Import and Export all buttons in its `import` and `export` slots, so a site keeps its button look; the element wires them and hides the export slot while `count` is zero.

`st-segmented` with no `options` is the named group (`role="group"`, `label`) around a site's own pressed buttons, which keep their state, handlers and look.

`st-backup-tools`'s status line stays out of the layout until the first import says something.
