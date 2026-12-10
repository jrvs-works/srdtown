---
'@srdtown/worker': patch
---

`bareUrls` (and so `handleErrorReport` and the browser reporter) reads each character a bounded number of times. A report full of `scheme://` runs with no query no longer costs time that grows with the square of its length.
