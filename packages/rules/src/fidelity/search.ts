import type { Anchor } from './collect'
import type { Book, Library, Tier } from './library'
import { pageAt, TIERS, viewOf } from './library'

/** A match: the tier it took, where it was, and whether it was near a cited page. */
export interface Hit {
  readonly tier: Tier
  readonly book: Book
  readonly page: number
  readonly near: boolean
}

/** How far from a cited page a match still counts as near it (a paragraph can cross a page). */
export const NEAR = 2

function findIn(text: string, needle: string, kind: 'name' | 'prose', tier: Tier): number {
  if (!needle) return -1
  if (kind === 'name' && tier !== 'skel') {
    // Whole words for names, so "Arm" does not match "Armour".
    let from = 0
    for (;;) {
      const i = text.indexOf(needle, from)
      if (i < 0) return -1
      const before = text[i - 1] ?? ' '
      const after = text[i + needle.length] ?? ' '
      if (!/[A-Za-z0-9]/.test(before) && !/[A-Za-z0-9]/.test(after)) return i
      from = i + 1
    }
  }
  return text.indexOf(needle)
}

const nearCache = new WeakMap<Book, Map<string, string>>()
function nearText(book: Book, page: number, tier: Tier): string {
  const cache = nearCache.get(book) ?? new Map<string, string>()
  nearCache.set(book, cache)
  const key = `${page}|${tier}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  let text = ''
  for (let p = page - NEAR; p <= page + NEAR; p++) {
    const body = book.pages.get(p)
    if (body !== undefined) text += `${body}\n`
  }
  const out = viewOf(text, tier, true)
  cache.set(key, out)
  return out
}

/**
 * `text` near a cited page, in every layer and tier; then anywhere, cited books first and then
 * every other (text reprinted or mis-cited), or only the cited books with `citedOnly`. The
 * skeleton tier is used only for prose of 20 or more letters, where it cannot match by chance.
 */
export function search(
  library: Library,
  text: string,
  kind: 'name' | 'prose',
  anchors: readonly Anchor[],
  citedOnly = false
): Hit | undefined {
  const cited = anchors.flatMap(anchor =>
    library.booksFor(anchor).map(book => ({ book, page: anchor.page }))
  )
  const skelLength = viewOf(text, 'skel', false).length
  const usable = (tier: Tier): boolean => tier !== 'skel' || (kind === 'prose' && skelLength >= 20)
  for (const tier of TIERS) {
    if (!usable(tier)) continue
    const needle = viewOf(text, tier, false)
    for (const { book, page } of cited) {
      if (page === undefined) continue
      if (findIn(nearText(book, page, tier), needle, kind, tier) < 0) continue
      let at = page
      for (let p = page - NEAR; p <= page + NEAR; p++) {
        const body = book.pages.get(p)
        if (body !== undefined && findIn(viewOf(body, tier, true), needle, kind, tier) >= 0) {
          at = p
          break
        }
      }
      return { tier, book, near: true, page: at }
    }
  }
  // Every tier of the cited books before any other book: a loose match where the data points
  // beats an exact one in a book it does not cite.
  const citedBooks = [...new Set(cited.map(c => c.book))]
  const groups = citedOnly
    ? [citedBooks]
    : [citedBooks, library.all.filter(book => !citedBooks.includes(book))]
  for (const group of groups) {
    for (const tier of TIERS) {
      if (!usable(tier)) continue
      const needle = viewOf(text, tier, false)
      for (const book of group) {
        const view = book.views.get(tier)
        if (!view) continue
        const i = findIn(view.text, needle, kind, tier)
        if (i >= 0) return { tier, book, near: false, page: pageAt(view.starts, view.nums, i) }
      }
    }
  }
  return undefined
}
