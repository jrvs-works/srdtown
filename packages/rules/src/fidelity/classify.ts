import type { Fuzzy, Hunk } from './align'
import { coverage, hunks, lev, nearestCited, pageWindow, tokensOf } from './align'
import type { Book } from './library'

/** What a site adds to the near-miss classifier. */
export interface ClassifyOptions {
  /**
   * A hunk the site accepts as a named deviation (a dropped cross-reference, a book typo it
   * corrects), by its rule id. Undefined: not one of the site's.
   */
  readonly deviation?: (hunk: Hunk, book: Book) => string | undefined
  /** A word's spelling in one convention, so "colour" and "color" compare equal as `spelling`. */
  readonly normalizeSpelling?: (token: string) => string
}

/** The longest run of book-only tokens at a page break still read as a running header. */
const HEADER = 6

/** A near-miss's verdict and reason. */
export type Classified =
  | { readonly verdict: 'verbatim'; readonly reason: 'artefact' }
  | { readonly verdict: 'deviation'; readonly reason: string }
  | { readonly verdict: 'unverified'; readonly reason: string }

/**
 * Files the differences between a string and its best-aligned passage: PDF text-layer noise only
 * (`verbatim artefact`), only the site's named deviations, or drift (`spelling`, `typo`,
 * `omission`, `added-text`, `paraphrase`).
 */
export function classifyFuzzy(
  text: string,
  fuzzy: Fuzzy,
  cited: ReadonlyMap<Book, readonly number[]>,
  options: ClassifyOptions = {}
): Classified {
  const book = fuzzy.book
  const data = tokensOf(text)
  const page = nearestCited(cited, book, fuzzy.page)
  const [lo, hi] = page !== undefined ? pageWindow(book, page) : [-1, -1]
  const covered = coverage(
    data,
    book,
    lo >= 0 ? lo : fuzzy.bStart - 400,
    hi >= 0 ? hi : fuzzy.bEnd + 400
  )
  // Book-side layout noise is dropped from each hunk; a hunk left empty was pure noise.
  const all = hunks(fuzzy.ops)
    .map(hunk => {
      const keep = hunk.bi.map(i => !book.noise[i])
      return {
        ...hunk,
        b: hunk.b.filter((_, k) => keep[k]),
        bi: hunk.bi.filter((_, k) => keep[k])
      }
    })
    .filter(hunk => hunk.d.length + hunk.b.length > 0)
  // The run touches a page's first or last token, and every token of it sits within HEADER
  // tokens of its page's start or end.
  const edgeOf = (i: number): readonly [number, number] | undefined =>
    book.pageTok.get(book.tokPage[i] ?? -1)
  const atPageBreak = (bi: readonly number[]): boolean => {
    const first = bi[0] ?? 0
    const last = bi.at(-1) ?? 0
    const touches = edgeOf(first)?.[0] === first || edgeOf(last)?.[1] === last + 1
    return (
      touches &&
      bi.every(i => {
        const range = edgeOf(i)
        return !!range && (i - range[0] < HEADER || range[1] - i <= HEADER)
      })
    )
  }
  const artefact = (hunk: Hunk): boolean =>
    // a word split or joined by a line break: book "pre vent", data "prevent" (not "1 2" for 12)
    (hunk.d.join('') === hunk.b.join('') &&
      hunk.d.length !== hunk.b.length &&
      /[a-z]/.test(hunk.d.join(''))) ||
    // a running header or page number: a few book-only tokens at a page's edge
    (hunk.d.length === 0 &&
      hunk.bi.length > 0 &&
      hunk.bi.length <= HEADER &&
      atPageBreak(hunk.bi)) ||
    // a superscript digit glued inside a word: book "scram2 bling", data "scrambling"
    (hunk.d.length > 0 &&
      /[a-z]\d+[a-z]/.test(hunk.b.join(' ')) &&
      hunk.d.join('') === hunk.b.join('').replace(/\d+/g, '')) ||
    // the text layer reordered columns: these data words do occur near the cited page
    (hunk.di.length >= 3 && hunk.di.every(i => covered[i]) && hunk.b.length >= 3)
  const real0 = all.filter(hunk => !artefact(hunk))
  if (real0.length === 0) return { verdict: 'verbatim', reason: 'artefact' }
  const named = real0.map(hunk => options.deviation?.(hunk, book))
  const real = real0.filter((_, i) => named[i] === undefined)
  if (real.length === 0) {
    return { verdict: 'deviation', reason: named.find(id => id !== undefined) ?? 'deviation' }
  }
  const spell = options.normalizeSpelling ?? ((token: string) => token)
  const spelling = (hunk: Hunk): boolean =>
    hunk.d.length === hunk.b.length &&
    hunk.d.every((t, i) => spell(t) === spell(hunk.b[i] ?? '') && t !== hunk.b[i])
  if (options.normalizeSpelling && real.every(spelling)) {
    return { verdict: 'unverified', reason: 'spelling' }
  }
  const typo = (hunk: Hunk): boolean =>
    spelling(hunk) ||
    (hunk.d.length === 1 &&
      hunk.b.length === 1 &&
      lev(hunk.d[0] ?? '', hunk.b[0] ?? '') <= 2 &&
      Math.max((hunk.d[0] ?? '').length, (hunk.b[0] ?? '').length) >= 3) ||
    // a dropped or added short word: "a", "the", a plural "s"
    (hunk.d.length + hunk.b.length === 1 && (hunk.d[0] ?? hunk.b[0] ?? '').length <= 3)
  if (real.every(typo)) return { verdict: 'unverified', reason: 'typo' }
  if (real.every(hunk => hunk.d.length === 0)) {
    // A book-only run that is mostly capitals is a heading the text layer interleaved.
    const total = real.reduce((n, hunk) => n + hunk.b.length, 0)
    const capitals = real.every(hunk =>
      hunk.bi.every(i => {
        const raw = book.rawTokens[i] ?? ''
        return /[A-Z]/.test(raw) && raw === raw.toUpperCase()
      })
    )
    if (capitals && total >= 2) return { verdict: 'verbatim', reason: 'artefact' }
    return { verdict: 'unverified', reason: 'omission' }
  }
  if (real.every(hunk => hunk.b.length === 0))
    return { verdict: 'unverified', reason: 'added-text' }
  return { verdict: 'unverified', reason: 'paraphrase' }
}
