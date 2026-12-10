---
'@srdtown/ui': patch
---

`st-tab-panel` no longer throws when it upgrades before the `st-tabs` around it, as it can on an Astro page that loads each element's script separately.
