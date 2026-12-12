---
'@srdtown/ui': minor
---

`st-toaster` grows what a site's toasts need: a `position` (bottom-center, bottom-left, bottom-right, top-center), `icons` per tone (and the close mark), and per toast an `id` (a toast posted with a live id replaces it in place), a `description`, an `action` and a `cancel` button, `closable`, `icon`, `onDismiss` and `onAutoClose`. A message may be a node. A toast's timer waits while it is hovered or focused, and while the toaster is out of the page. `native` draws the toasts in the toaster's light DOM, for a site that styles them itself. `label` names the region, now a labelled polite live region rather than `role="status"` (which re-read the whole stack on each change). `dismissToast(id?)` and `activeToasts()` join `toast()`.
