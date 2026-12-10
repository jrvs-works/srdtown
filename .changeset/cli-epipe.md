---
'@srdtown/gates': patch
'@srdtown/rules': patch
---

`srdtown-gates` and `srdtown-rules` stop quietly when their output is piped into a reader that closes early (`| head`), instead of crashing with EPIPE; the exit code is still the run's own.
