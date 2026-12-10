import type { Fuzzy } from './align'
import { fuzzy, hunks, tokensOf } from './align'
import type { ClassifyOptions } from './classify'
import { classifyFuzzy } from './classify'
import type { ProseItem } from './collect'
import { fidelityStamp, proseHash } from './hash'
import type { Book, Library } from './library'
import { viewOf } from './library'
import type { LockFile, LockOptions, Verdict } from './lock'
import {
  BASE_REASONS,
  formatLockEntry,
  isEditionName,
  parseLockEntry,
  REASON_PATTERN
} from './lock'
import { search } from './search'

/** One string's verdict, where it was read, and the stamp binding the two. */
export interface FidelityResult {
  readonly item: ProseItem
  readonly verdict: Verdict
  readonly reason?: string
  readonly book?: string
  readonly page?: number
  /** For a near-miss: how well it aligned, 0 to 1. */
  readonly score?: number
  /** For a near-miss: the first few differences, data then book. Local output only. */
  readonly diff?: string
  readonly stamp: string
}

/** A rewrite of a string that a site's rule allows: markup removed, a placeholder filled. */
export interface Rewrite {
  readonly text: string
  /** The rule id the verdict cites when only the rewrite matches. */
  readonly rule: string
}

/** What a site adds to the comparison. */
export interface VerifyOptions extends ClassifyOptions {
  /** Rewrites to try after the text as written, each counted only where the record is cited. */
  readonly rewrites?: (item: ProseItem) => readonly Rewrite[]
  /**
   * A verdict the site rules without the books (text it writes itself, boilerplate). `count` is
   * how many strings in the dataset share this text.
   */
  readonly ruling?: (
    item: ProseItem,
    count: number
  ) => { readonly verdict: Verdict; readonly reason?: string } | undefined
}

const passage = (book: Book, page: number, text: string): string =>
  `${book.spec.id} ${book.file} ${book.layer} p.${page}\n${text}`

function shortDiff(f: Fuzzy): string {
  return hunks(f.ops)
    .filter(h => !(h.d.join('') === h.b.join('') && h.d.length !== h.b.length))
    .slice(0, 3)
    .map(h => {
      const book = h.bi
        .slice(0, 8)
        .map(i => f.book.rawTokens[i])
        .join(' ')
      return `data[${h.d.slice(0, 8).join(' ') || '-'}] book[${book || '-'}]`
    })
    .join(' | ')
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z"'(])/)
    .map(s => s.trim())
    .filter(s => viewOf(s, 'skel', false).length >= 20)
}

/**
 * Compares every string with the books and gives each a verdict:
 *
 * 1. a match as written, or as a site rewrite near the cited page: `verbatim` (`elsewhere`,
 *    `other-book`) or `deviation <rule>`;
 * 2. the site's `ruling`;
 * 3. a near-miss aligned and classified (`classifyFuzzy`);
 * 4. every sentence found apart but not the whole: `unverified split-merged`;
 * 5. otherwise `unverified-source` (no local text), `authored structural`, or
 *    `unverified no-match`.
 */
export function verifyProse(
  library: Library,
  items: readonly ProseItem[],
  options: VerifyOptions = {}
): FidelityResult[] {
  const count = new Map<string, number>()
  for (const item of items) count.set(item.text, (count.get(item.text) ?? 0) + 1)
  const results: FidelityResult[] = []
  for (const item of items) {
    const done = (
      verdict: Verdict,
      reason: string | undefined,
      where: { book?: string; page?: number; score?: number; diff?: string; evidence?: string }
    ): void => {
      const { evidence = '', ...rest } = where
      results.push({
        item,
        verdict,
        ...(reason ? { reason } : {}),
        ...rest,
        stamp: fidelityStamp(item.text, verdict, reason, evidence)
      })
    }
    const verifiable = item.anchors.some(anchor => library.isLocal(anchor))
    const citedSpecs = new Set(item.anchors.flatMap(a => library.booksFor(a).map(b => b.spec)))
    const cited = new Map<Book, number[]>()
    for (const anchor of item.anchors) {
      if (anchor.page === undefined) continue
      for (const book of library.booksFor(anchor)) {
        const pages = cited.get(book) ?? []
        if (!pages.includes(anchor.page)) pages.push(anchor.page)
        cited.set(book, pages)
      }
    }
    const candidates = [{ text: item.text }, ...(options.rewrites?.(item) ?? [])] as const
    const hasPage = item.anchors.some(anchor => anchor.page !== undefined)

    let matched = false
    for (const candidate of candidates) {
      const rule = 'rule' in candidate ? candidate.rule : undefined
      const hit = search(
        library,
        candidate.text,
        item.kind,
        item.anchors,
        !!rule && citedSpecs.size > 0
      )
      if (!hit) continue
      if (rule && citedSpecs.size > 0 && hasPage && !hit.near) continue
      const where = {
        book: hit.book.spec.id,
        page: hit.page,
        evidence: passage(hit.book, hit.page, hit.book.pages.get(hit.page) ?? '')
      }
      if (rule) done('deviation', rule, where)
      else if (hit.near) done('verbatim', undefined, where)
      else if (item.anchors.length > 0 && !citedSpecs.has(hit.book.spec)) {
        done('verbatim', 'other-book', where)
      } else if (hasPage && citedSpecs.has(hit.book.spec)) done('verbatim', 'elsewhere', where)
      else done('verbatim', undefined, where)
      matched = true
      break
    }
    if (matched) continue

    const ruled = options.ruling?.(item, count.get(item.text) ?? 0)
    if (ruled) {
      done(ruled.verdict, ruled.reason, {})
      continue
    }

    // Every candidate is aligned and the best kept; the text as written wins a tie.
    const citedBooks = library.all.filter(book => citedSpecs.has(book.spec))
    let primary: { text: string; rule?: string } = { text: item.text }
    let best: Fuzzy | undefined
    for (const candidate of candidates) {
      const rule = 'rule' in candidate ? candidate.rule : undefined
      let found = fuzzy(candidate.text, citedBooks.length ? citedBooks : library.all, cited)
      if ((!found || found.score < 0.85) && citedBooks.length) {
        const elsewhere = fuzzy(
          candidate.text,
          library.all.filter(book => !citedSpecs.has(book.spec)),
          cited
        )
        if (elsewhere && (!found || elsewhere.score > found.score)) found = elsewhere
      }
      if (found && (!best || found.score > best.score)) {
        best = found
        primary = { text: candidate.text, ...(rule ? { rule } : {}) }
      }
    }
    const tokens = tokensOf(primary.text)
    // Short strings align by chance, so they need more; a source with no local text is matched
    // elsewhere only when it is plainly a reprint.
    const need = !verifiable ? 0.85 : tokens.length < 6 ? 0.8 : tokens.length < 12 ? 0.7 : 0.6
    const where = best
      ? {
          book: best.book.spec.id,
          page: best.page,
          score: Math.round(best.score * 1000) / 1000,
          diff: shortDiff(best),
          evidence: passage(
            best.book,
            best.page,
            best.book.rawTokens.slice(best.bStart, best.bEnd).join(' ')
          )
        }
      : {}
    if (
      best &&
      best.score >= need &&
      tokens.length >= 3 &&
      !(item.structural && best.score < 0.85)
    ) {
      const classified = classifyFuzzy(primary.text, best, cited, options)
      if (primary.rule && classified.verdict === 'verbatim') done('deviation', primary.rule, where)
      else done(classified.verdict, classified.reason, where)
      continue
    }

    const parts = sentences(primary.text)
    if (parts.length >= 2 && parts.every(s => search(library, s, 'prose', item.anchors))) {
      done('unverified', 'split-merged', where)
      continue
    }

    if (!verifiable) done('unverified-source', undefined, where)
    else if (item.structural) done('authored', 'structural', where)
    else done('unverified', 'no-match', where)
  }
  return results
}

/**
 * The lock that `results` make, for `editions` (book id to the file read for it). Throws when a
 * reason or an edition name could not be read back by `compareWithLock` with `options`.
 */
export function lockFromResults(
  results: readonly FidelityResult[],
  editions: Readonly<Record<string, string>>,
  options: Pick<LockOptions, 'reasons'> = {}
): LockFile {
  const accepted = new Set([...BASE_REASONS, ...(options.reasons ?? [])])
  for (const result of results) {
    if (result.reason === undefined) continue
    if (!REASON_PATTERN.test(result.reason)) {
      throw new RangeError(`${result.item.key}: reason "${result.reason}" is not [a-z0-9_-]+`)
    }
    if (!accepted.has(result.reason)) {
      throw new RangeError(
        `${result.item.key}: reason "${result.reason}" is not in the lock's reasons`
      )
    }
  }
  for (const [id, file] of Object.entries(editions)) {
    if (!isEditionName(id) || !isEditionName(file)) {
      throw new RangeError(`edition ${id}: "${file}" is not a book file name a lock can hold`)
    }
  }
  return {
    editions,
    entries: Object.fromEntries(
      results.map(result => [
        result.item.key,
        formatLockEntry({
          hash: proseHash(result.item.text),
          stamp: result.stamp,
          verdict: result.verdict,
          ...(result.reason ? { reason: result.reason } : {})
        })
      ])
    )
  }
}

/** A lock entry the books no longer agree with. */
export interface LockMismatch {
  readonly key: string
  /** What the books say now against what the lock holds. */
  readonly problem: string
}

/**
 * The books-side check: re-verified `results` against a committed lock. Every result needs an
 * entry with its text's hash, its verdict and reason, and its stamp; a stamp that differs means
 * the book passage or the evidence moved, so the lock was not written from these books.
 */
export function lockMismatches(
  results: readonly FidelityResult[],
  file: LockFile,
  options: Pick<LockOptions, 'reasons'> = {}
): LockMismatch[] {
  const reasons = [...BASE_REASONS, ...(options.reasons ?? [])]
  const out: LockMismatch[] = []
  for (const result of results) {
    const key = result.item.key
    const raw = file.entries[key]
    if (raw === undefined) {
      out.push({ key, problem: 'no lock entry' })
      continue
    }
    const entry = parseLockEntry(raw, reasons)
    if (typeof entry === 'string') {
      out.push({ key, problem: entry })
      continue
    }
    const now = `${result.verdict}${result.reason ? ` ${result.reason}` : ''}`
    const locked = `${entry.verdict}${entry.reason ? ` ${entry.reason}` : ''}`
    if (entry.hash !== proseHash(result.item.text)) {
      out.push({ key, problem: 'the lock is for other text' })
    } else if (now !== locked) out.push({ key, problem: `${now} now, locked as ${locked}` })
    else if (entry.stamp !== result.stamp) {
      out.push({ key, problem: 'stamp differs: the book passage or its evidence changed' })
    }
  }
  return out
}
