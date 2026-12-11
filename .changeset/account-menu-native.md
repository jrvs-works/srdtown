---
'@srdtown/ui': minor
---

`st-account-menu` takes `native`: a menu of the site's own trigger (slot `trigger`) and rows (`role="menuitem"` children, `role="separator"` between groups), in the site's look. The element runs the menu-button pattern (open from the trigger by click, Enter, Space or the arrows; looping arrows, Home, End and typeahead between rows; the pointer highlights; Enter, Space or a click choose; a choice, Escape or a click outside close it, a choice or Escape returning focus to the trigger; Tab closes), marks the highlighted row `data-highlighted`, names the menu by `label`, sets `--st-menu-available-height` on the panel and fires `st-toggle`.
