---
'@srdtown/ui': patch
---

`st-toaster` lets its notices' clocks run again when the notice that held the keyboard focus is taken away (its Undo pressed, say): browsers often send no `focusout` for a node that leaves, which held every later notice for good.
