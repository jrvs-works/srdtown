---
'@srdtown/ui': minor
---

`st-search` gains `autoactive`: the first suggestion is highlighted as soon as there is one, so Enter goes there (a command palette). The highlighted suggestion scrolls into view as the arrows move it, and the kicker and the no-results line are parts (`::part(kicker)`, `::part(none)`).
