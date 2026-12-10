/**
 * Where a rule came from: the book as the game's config names it, and the page in that book's
 * PDF. Every entity an SRD site publishes carries one, so a reader can check the site against
 * the book.
 */
export interface Source {
  /** A key of `GameConfig.books`, e.g. "SRD 2.0" or "Core". */
  readonly book: string
  /** The PDF page, counted from 1. */
  readonly page: number
}

/** True when `value` has a non-empty `book` and a positive whole `page`. */
export function isSource(value: unknown): value is Source {
  if (typeof value !== 'object' || value === null) return false
  const { book, page } = value as { book?: unknown; page?: unknown }
  return typeof book === 'string' && book.length > 0 && Number.isInteger(page) && Number(page) > 0
}

/** The short citation every SRD site prints: "SRD 2.0 p.12". */
export function formatCitation(source: Source): string {
  return `${source.book} p.${source.page}`
}
