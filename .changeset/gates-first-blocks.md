---
'@srdtown/gates': minor
---

A `first` check can say `blocks: false`, so its failure no longer skips the other checks: every check reports in one run when the files the rest read are still in place. A failing blocking `first` check now also skips the `first` checks after it (before, they still ran against what it failed to write).
