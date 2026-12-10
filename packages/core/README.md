# @srdtown/core

Game-neutral contracts every SrdTown package and SRD site shares. No game text lives here.

- `Source`, `formatCitation`, `isSource`: where a rule came from (`SRD 2.0 p.12`).
- `slugify`, `isSlug`, `entityPath`: slugs are the only ids links use (`/classes/bard/`).
- `GameConfig`, `defineGame`, `currentEdition`: a game's books, editions and licence manifest, checked at load.
- `createRegistry`: the family's game registry, e.g. for a game typeahead.
- Dataset checks, each reporting a `Diagnostic` (`check`, `file`, `path`, `message`): `findDuplicateIds`, `findSlugCollisions`, `findBrokenLinks`, `findSelfCitations`, `findDuplicateKeys` (a JSON key written twice, which `JSON.parse` hides) and `validateCollections` (any [Standard Schema](https://standardschema.dev): zod, valibot, arktype). `selectChecks` reads `--only=a,b`; `formatDiagnostics` prints the report.
- Editions: freeze a past edition (`snapshotOf`, `fromSnapshot`), list them (`orderEditions`, `editionPairs`), and show what changed (`diffEditions`, `diffCollection`, `diffEntity`, `wordDiff`).
- The errata ledger: which official corrections touch which entity, in the site's own words (`parseErrataLedger`, `errataFor`, `brokenErrata`).

```ts
import { defineGame, formatCitation } from '@srdtown/core'
```

MIT. Part of [SrdTown](https://srd.town).
