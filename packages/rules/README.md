# @srdtown/rules

One package for a game's private rules text: extract the PDFs, find a rule with its page, and (next release) check a site's data against the books. It holds no rules text: each site points it at its own private rules repo.

- `extractAll`, `extractPdf`: write `extracted/<book>.txt` (poppler's reading order) and `extracted/raw/<book>.txt` (content-stream order) from the PDFs, with a `<!-- page N -->` marker before each page. Needs `pdftotext`.
- `findExtractDir`: finds the extract (`$RULES_EXTRACT_DIR`, `rules/extracted`, the main checkout's, or a sibling rules repo's).
- `splitPages`, `readPages`: page number to text.
- `fold`, `joinWraps`: typography folded and line wraps joined, so a term matches across a line break.
- `findHits`, `formatHit`, `termPattern`, `snippets`: term search that cites `Book p.N`.
- `pickLatest`: which extract file is which book, latest edition first.

Once the package is a dependency of the site:

```bash
bunx srdtown-rules find ember die --dir=../example-rules/extracted
bunx srdtown-rules extract rules
```

```ts
import { findHits, formatHit } from '@srdtown/rules'
```

MIT. Part of [SrdTown](https://srd.town).
