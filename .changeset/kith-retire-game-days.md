---
"@srdtown/kith": minor
---

Kith runs campaigns only: the game-day routes (`/game-days`, `/game-days/{id}`, `/game-days/{id}/interest`, `/game-days/{id}/seat`) and the `GameDay` and `BoardHome` types are gone, a listing's and a home base's `kind` is only `campaign`, and sessions and agenda rows no longer carry `gameDayId`.
