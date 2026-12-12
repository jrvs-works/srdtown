---
'@srdtown/ui': patch
---

`st-toaster` holds its notices' clocks while the page is hidden (another tab, a minimised window), and gives each at least a second once the page shows again, so an Undo is still there when the reader comes back.

A notice's `onAutoClose` therefore waits for the reader to come back: a site that commits work when an Undo times out should also commit on `pagehide`.
