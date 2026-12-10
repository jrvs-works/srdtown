---
'@srdtown/bot': patch
---

`createTermFinder` finds names with their own punctuation (`Light & Flame`, `Warden: Ember-Born`, `Will-O'-Wisp`). A message may space the punctuation between a name's words differently (`Light&Flame`) or leave it out (`warden ember-born`), as before; hyphens and apostrophes inside a word stay as written; a name typed exactly as another is written finds that other one. The Unicode hyphens (U+2010, U+2011) read as a hyphen and the no-break spaces (U+00A0, U+202F) as a space. Punctuation the name does not have, en and em dashes included, still ends a name.
