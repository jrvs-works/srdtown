---
'@srdtown/ui': minor
---

`st-install-prompt` takes `native`, which keeps the site's own button (its child) as the control, and exports `holdInstallOffer(event)` for a site that catches `beforeinstallprompt` itself before the module loads.
