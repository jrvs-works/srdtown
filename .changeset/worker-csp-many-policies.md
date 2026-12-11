---
'@srdtown/worker': patch
---

`cspProblems` reads a `_headers` file's policies as a browser applies them. A policy that leaves a directive out restricts nothing there, so a path's extra `frame-ancestors`-only policy no longer counts as an unguarded `connect-src` or a blocked Web Analytics beacon, as long as the site-wide `/*` policy restricts `connect-src` (or the path's own does). A path that detaches the site-wide policy (`! Content-Security-Policy`) must guard reports itself. Comma-joined policies are read apart, and keywords such as `'self'` match in any case.
