---
'@srdtown/ui': minor
---

`st-segmented` holding a site's own buttons is itself the named group (`role="group"`, `aria-label` from `label`), so server-rendered markup that writes those attributes has its group before any script, and tests find it without reaching into a shadow root.
