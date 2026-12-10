# @srdtown/core

Game-neutral contracts every SrdTown package and SRD site shares. No game text lives here.

- `Source`, `formatCitation`, `isSource`: where a rule came from (`SRD 2.0 p.12`).
- `slugify`, `isSlug`, `entityPath`: slugs are the only ids links use (`/classes/bard/`).
- `GameConfig`, `defineGame`, `currentEdition`: a game's books, editions and licence manifest, checked at load.
- `createRegistry`: the family's game registry, e.g. for a game typeahead.

```ts
import { defineGame, formatCitation } from '@srdtown/core'
```

MIT. Part of [SrdTown](https://srd.town).
