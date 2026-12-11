---
'@srdtown/ui': patch
---

`st-tabs` waits for its tabs and panels to be defined before it drives them (and leaves a row not yet upgraded to draw itself), so a page that loads the tab modules after drawing its tabs no longer throws (`tab.requestUpdate is not a function`) when the root upgrades first.
