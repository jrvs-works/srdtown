import type { Anchor } from './collect'
import { fold } from '../fold'

/**
 * Text views, each more lenient than the last: whitespace collapsed; typography folded; line-end
 * hyphens joined; case folded; a skeleton of letters and digits only (a `|` between two numbers).
 */
export const TIERS = ['ws', 'typo', 'hyph', 'case', 'skel'] as const
export type Tier = (typeof TIERS)[number]

const ws = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** `text` in a tier's view. The book side keeps a compound split at a line end until `hyph`. */
export function viewOf(text: string, tier: Tier, bookSide: boolean): string {
  if (tier === 'ws') return ws(text)
  let out = fold(text)
  if (bookSide) out = out.replace(/-[ \t]*\n\s*/g, tier === 'typo' ? '-' : '')
  out = out.replace(/\s*-\s*/g, '-')
  if (tier === 'typo' || tier === 'hyph') return ws(out)
  if (tier === 'case') return ws(out).toLowerCase()
  // Digit runs keep a separator, so "1-2" and "12" stay different.
  return out
    .toLowerCase()
    .replace(/(\d)[^a-z0-9]+(?=\d)/g, '$1|')
    .replace(/[^a-z0-9|]+/g, '')
}

/** Which citations a book answers for. */
export interface BookSpecAnswers {
  /** The label verdicts cite. */
  readonly id: string
  /**
   * The anchors this book's text answers for. `partial`: the anchor also covers material with no
   * local text, so a miss there is `unverified-source`, not drift.
   */
  readonly answers: readonly {
    readonly source: string
    readonly booklet?: string
    readonly partial?: boolean
  }[]
}

/** One layer of one book's extract, read into pages. */
export interface BookLayer {
  readonly spec: BookSpecAnswers
  /** "flow" or "raw". */
  readonly layer: string
  /** The extract file it was read from, for the stamp's evidence. */
  readonly file: string
  readonly pages: ReadonlyMap<number, string>
}

const TOKEN = /[A-Za-z0-9]+/g

/** A layer prepared for search: every tier's text, and its tokens for alignment. */
export interface Book extends BookLayer {
  readonly views: ReadonlyMap<
    Tier,
    { readonly text: string; readonly starts: number[]; readonly nums: number[] }
  >
  readonly tokens: readonly string[]
  readonly rawTokens: readonly string[]
  readonly tokPage: readonly number[]
  /** Page to its token range, [first, last + 1). */
  readonly pageTok: ReadonlyMap<number, readonly [number, number]>
  /** Bigram to the token positions it starts at. */
  readonly gram: ReadonlyMap<string, number[]>
  /** 1 where a token is layout noise (a page number, a stamp letter): free to skip in alignment. */
  readonly noise: Uint8Array
}

/**
 * Prepares a layer. `isNoise` marks layout tokens alignment may skip (a book's stamp letters or
 * tech tags); by default none, so a number the data drops is a difference, not noise.
 */
export function prepareBook(
  layer: BookLayer,
  isNoise: (raw: string) => boolean = () => false
): Book {
  const views = new Map<Tier, { text: string; starts: number[]; nums: number[] }>()
  for (const tier of TIERS) {
    let text = ''
    const starts: number[] = []
    const nums: number[] = []
    for (const [n, page] of layer.pages) {
      starts.push(text.length)
      nums.push(n)
      const piece = viewOf(`${page}\n`, tier, true)
      // Numbers on either side of a page break stay apart in the skeleton, as within a page.
      if (tier === 'skel') text += /\d$/.test(text) && /^\d/.test(piece) ? `|${piece}` : piece
      else text += `${piece} `
    }
    views.set(tier, { text, starts, nums })
  }
  const tokens: string[] = []
  const rawTokens: string[] = []
  const tokPage: number[] = []
  const pageTok = new Map<number, [number, number]>()
  for (const [n, page] of layer.pages) {
    const lo = tokens.length
    for (const match of fold(page).matchAll(TOKEN)) {
      tokens.push(match[0].toLowerCase())
      rawTokens.push(match[0])
      tokPage.push(n)
    }
    pageTok.set(n, [lo, tokens.length])
  }
  const gram = new Map<string, number[]>()
  for (let i = 0; i + 1 < tokens.length; i++) {
    const key = `${tokens[i]} ${tokens[i + 1]}`
    const list = gram.get(key)
    if (list) list.push(i)
    else gram.set(key, [i])
  }
  const noise = new Uint8Array(tokens.length)
  rawTokens.forEach((raw, i) => {
    if (isNoise(raw)) noise[i] = 1
  })
  return { ...layer, views, tokens, rawTokens, tokPage, pageTok, gram, noise }
}

/** Every book layer, indexed by the anchors each answers for. */
export class Library {
  readonly all: readonly Book[]
  private readonly byAnchor = new Map<string, Book[]>()

  constructor(books: readonly Book[]) {
    this.all = books
    for (const book of books) {
      for (const answer of book.spec.answers) {
        const key = `${answer.source}|${answer.booklet ?? ''}`
        const list = this.byAnchor.get(key) ?? []
        if (!list.includes(book)) this.byAnchor.set(key, [...list, book])
      }
    }
  }

  /**
   * The layers that hold an anchor's text. An anchor with no booklet takes every booklet; a
   * booklet no layer names falls back to the layers that answer for the whole source.
   */
  booksFor(anchor: Anchor): readonly Book[] {
    if (anchor.booklet === undefined) {
      return this.all.filter(book => book.spec.answers.some(a => a.source === anchor.source))
    }
    return (
      this.byAnchor.get(`${anchor.source}|${anchor.booklet}`) ??
      this.byAnchor.get(`${anchor.source}|`) ??
      []
    )
  }

  /** Whether local text covers everything this anchor can cite. */
  isLocal(anchor: Anchor): boolean {
    const answers = this.booksFor(anchor).flatMap(book =>
      book.spec.answers.filter(
        a =>
          a.source === anchor.source &&
          (a.booklet === undefined || anchor.booklet === undefined || a.booklet === anchor.booklet)
      )
    )
    // With no booklet the citation can point into any of them, so every one must be whole.
    if (anchor.booklet === undefined) {
      return answers.length > 0 && answers.every(a => !a.partial)
    }
    return answers.some(a => !a.partial)
  }
}

/** The page a position in a tier's text falls on. */
export function pageAt(starts: readonly number[], nums: readonly number[], pos: number): number {
  let lo = 0
  let hi = starts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if ((starts[mid] ?? 0) <= pos) lo = mid
    else hi = mid - 1
  }
  return nums[lo] ?? -1
}
