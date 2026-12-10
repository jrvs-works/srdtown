---
'@srdtown/ui': minor
---

`st-switch`'s `change` is cancelable: `preventDefault()` puts the switch back, so a page can wait for a save before showing the new state. A listener higher up that already called `preventDefault()` on a bubbling `change` now puts the switch back too. Its thumb is a part (`::part(thumb)`).
