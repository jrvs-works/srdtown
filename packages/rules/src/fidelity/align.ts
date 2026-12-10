import { fold } from '../fold'
import type { Book } from './library'
import { NEAR } from './search'

/** One step of an alignment: a match, a substitution, a data-only token, or a book-only token. */
export interface Op {
  readonly op: '=' | 'sub' | 'del' | 'ins'
  readonly d?: string
  readonly b?: string
  readonly bi?: number
  readonly di?: number
}

/** The best alignment of a string found in a book. */
export interface Fuzzy {
  /** 1 minus edits per data token. */
  readonly score: number
  readonly book: Book
  readonly page: number
  readonly ops: readonly Op[]
  readonly bStart: number
  readonly bEnd: number
}

const TOKEN = /[A-Za-z0-9]+/g

/** `text`'s lower-case word tokens, after the typography fold. */
export function tokensOf(text: string): string[] {
  return [...fold(text).matchAll(TOKEN)].map(match => match[0].toLowerCase())
}

/** Semi-global alignment: all of `data` against a free-ended slice of `book[w0..w1)`. */
export function align(
  data: readonly string[],
  book: readonly string[],
  w0: number,
  w1: number,
  noise: Uint8Array
): { cost: number; ops: Op[]; s: number; e: number } {
  const m = data.length
  const n = w1 - w0
  const width = n + 1
  const dp = new Int32Array((m + 1) * width)
  const at = (i: number, j: number): number => dp[i * width + j] ?? 0
  for (let i = 1; i <= m; i++) dp[i * width] = i
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const sub = at(i - 1, j - 1) + (data[i - 1] === book[w0 + j - 1] ? 0 : 1)
      const del = at(i - 1, j) + 1
      const ins = at(i, j - 1) + (noise[w0 + j - 1] ? 0 : 1)
      dp[i * width + j] = Math.min(sub, del, ins)
    }
  }
  let best = Number.POSITIVE_INFINITY
  let bj = 0
  for (let j = 0; j <= n; j++) {
    if (at(m, j) < best) {
      best = at(m, j)
      bj = j
    }
  }
  const ops: Op[] = []
  let i = m
  let j = bj
  while (i > 0) {
    const cur = at(i, j)
    const same = data[i - 1] === book[w0 + j - 1]
    if (j > 0 && cur === at(i - 1, j - 1) + (same ? 0 : 1)) {
      ops.push({
        op: same ? '=' : 'sub',
        ...(data[i - 1] !== undefined ? { d: data[i - 1] } : {}),
        ...(book[w0 + j - 1] !== undefined ? { b: book[w0 + j - 1] } : {}),
        bi: w0 + j - 1,
        di: i - 1
      })
      i--
      j--
    } else if (cur === at(i - 1, j) + 1) {
      ops.push({ op: 'del', ...(data[i - 1] !== undefined ? { d: data[i - 1] } : {}), di: i - 1 })
      i--
    } else if (j > 0) {
      ops.push({
        op: 'ins',
        ...(book[w0 + j - 1] !== undefined ? { b: book[w0 + j - 1] } : {}),
        bi: w0 + j - 1
      })
      j--
    } else break
  }
  ops.reverse()
  return { cost: best, ops, s: w0 + j, e: w0 + bj }
}

/** A cited page's token range with its neighbours, or [-1, -1] when the book has none. */
export function pageWindow(book: Book, page: number): [number, number] {
  let lo = -1
  let hi = -1
  for (let p = page - NEAR; p <= page + NEAR; p++) {
    const range = book.pageTok.get(p)
    if (!range || range[0] === range[1]) continue
    if (lo < 0) lo = range[0]
    hi = range[1]
  }
  return [lo, hi]
}

/** Whether `page` of `book` is within NEAR of any page cited in it. */
export function isNearCited(
  cited: ReadonlyMap<Book, readonly number[]>,
  book: Book,
  page: number
): boolean {
  return (cited.get(book) ?? []).some(c => Math.abs(page - c) <= NEAR)
}

/** The cited page of `book` nearest `page`, if any. */
export function nearestCited(
  cited: ReadonlyMap<Book, readonly number[]>,
  book: Book,
  page: number
): number | undefined {
  let best: number | undefined
  for (const c of cited.get(book) ?? []) {
    if (best === undefined || Math.abs(page - c) < Math.abs(page - best)) best = c
  }
  return best
}

/**
 * The best alignment of `text` in `books`: candidate windows found by bigram voting, plus each
 * cited page's window. The cited passage wins unless another is clearly better, since books
 * reprint near-identical text. Undefined for fewer than three tokens.
 */
export function fuzzy(
  text: string,
  books: readonly Book[],
  cited: ReadonlyMap<Book, readonly number[]>
): Fuzzy | undefined {
  const data = tokensOf(text)
  if (data.length < 3) return undefined
  let best: Fuzzy | undefined
  let bestNear: Fuzzy | undefined
  const consider = (book: Book, w0: number, w1: number, forceNear: boolean): void => {
    const a = align(data, book.tokens, w0, w1, book.noise)
    const score = 1 - a.cost / data.length
    const page = book.tokPage[a.s] ?? -1
    const isNear = forceNear || isNearCited(cited, book, page)
    const candidate = { score, book, page, ops: a.ops, bStart: a.s, bEnd: a.e }
    if (!best || score > best.score) best = candidate
    if (isNear && (!bestNear || score > bestNear.score)) bestNear = candidate
  }
  for (const book of books) {
    const votes = new Map<number, number>()
    for (let i = 0; i + 1 < data.length; i++) {
      const at = book.gram.get(`${data[i]} ${data[i + 1]}`)
      if (!at || at.length > 400) continue
      for (const p of at) {
        const diagonal = Math.round((p - i) / 4) * 4
        votes.set(diagonal, (votes.get(diagonal) ?? 0) + 1)
      }
    }
    const diagonals = [...votes]
      .map(([d, n]) => {
        const page = book.tokPage[Math.max(0, d)] ?? -1
        return [d, n * (isNearCited(cited, book, page) ? 1.5 : 1)] as const
      })
      .sort((x, y) => y[1] - x[1] || x[0] - y[0])
      .slice(0, 4)
    for (const c of cited.get(book) ?? []) {
      const [lo, hi] = pageWindow(book, c)
      if (lo >= 0) consider(book, lo, hi, true)
    }
    for (const [d] of diagonals) {
      const slack = Math.max(10, Math.ceil(data.length * 0.5))
      consider(
        book,
        Math.max(0, d - slack),
        Math.min(book.tokens.length, d + data.length + slack),
        false
      )
    }
  }
  const near = bestNear as Fuzzy | undefined
  const any = best as Fuzzy | undefined
  if (near && any && near.score >= any.score - 0.1) return near
  return any
}

/** An alignment's differences as hunks: runs of non-matching ops. */
export interface Hunk {
  readonly d: string[]
  readonly b: string[]
  readonly bi: number[]
  readonly di: number[]
}

export function hunks(ops: readonly Op[]): Hunk[] {
  const out: Hunk[] = []
  let cur: Hunk | undefined
  for (const op of ops) {
    if (op.op === '=') {
      cur = undefined
      continue
    }
    if (!cur) {
      cur = { d: [], b: [], bi: [], di: [] }
      out.push(cur)
    }
    if (op.d !== undefined && op.op !== 'ins') {
      cur.d.push(op.d)
      if (op.di !== undefined) cur.di.push(op.di)
    }
    if (op.b !== undefined && op.op !== 'del') {
      cur.b.push(op.b)
      if (op.bi !== undefined) cur.bi.push(op.bi)
    }
  }
  return out
}

/** Levenshtein distance. */
export function lev(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (cur[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
    }
    prev = cur
  }
  return prev[b.length] ?? 0
}

/** Which data tokens a three-word run of the book's tokens [lo, hi) also holds. */
export function coverage(data: readonly string[], book: Book, lo: number, hi: number): boolean[] {
  const grams = new Set<string>()
  for (let i = Math.max(0, lo); i + 2 < Math.min(hi, book.tokens.length); i++) {
    grams.add(`${book.tokens[i]} ${book.tokens[i + 1]} ${book.tokens[i + 2]}`)
  }
  const covered = data.map(() => false)
  for (let i = 0; i + 2 < data.length; i++) {
    if (grams.has(`${data[i]} ${data[i + 1]} ${data[i + 2]}`)) {
      covered[i] = covered[i + 1] = covered[i + 2] = true
    }
  }
  return covered
}
