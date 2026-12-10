/**
 * The terms a chat message names: what a "Look up" message menu answers with.
 *
 * Names match whole words, longest first, so "Reactor Overload" wins over
 * "Reactor". A name's own punctuation is part of it ("Light & Flame",
 * "Warden: Ember-Born"), though a message may leave out or respace the punctuation between its
 * words (one-word hyphenations stay as written); any other
 * punctuation ends a name. Chat is full of ordinary words that are also game terms
 * ("cover", "close"), so by default a capitalised one-word name matches only
 * where the message capitalises it too, while a name of two words or more
 * matches in any case.
 * `matchCase: 'always'` holds every name to its own capitals.
 */

/** A name to find, and what finding it gives back. */
export interface Term<T> {
  readonly name: string
  readonly value: T
}

export interface TermFinderOptions {
  /** The most terms one message yields. Default 5. */
  readonly max?: number
  /** The longest name, in words, worth trying. Default 6. */
  readonly maxWords?: number
  /** The shortest one-word name, in characters. Default 3. */
  readonly minLength?: number
  /** `single-word` (default): one-word names need their capital. `always`: every name matches case. */
  readonly matchCase?: 'single-word' | 'always'
}

/** A term found in a message, with the words that named it as the message wrote them. */
export interface FoundTerm<T> {
  readonly value: T
  readonly matched: string
}

const WORD = /[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*/gu

/**
 * Curly apostrophes read as straight ones, the Unicode hyphens (U+2010, and
 * the no-break U+2011) as a hyphen, and the no-break spaces (U+00A0, U+202F)
 * as a space, in names and in messages. En and em dashes stay punctuation between words.
 */
const plain = (text: string): string =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/[\u2010\u2011]/g, '-')
    .replace(/[\u00a0\u202f]/g, ' ')

/**
 * What stands between two words of a name, as a key reads it: spaces alone
 * are one space; punctuation is kept without the spaces around it, so
 * "Warden: Ember-Born" and "Warden:Ember-Born" are one key. A line break is
 * never inside a name.
 */
const gapOf = (gap: string): string | null => {
  if (/[\n\r\u2028\u2029]/.test(gap)) return null
  const marks = gap.replace(/\s+/g, '')
  // Fenced, so "Ash - marked" (a gap) never reads as the one word "Ash-marked".
  return marks === '' ? ' ' : `\u0001${marks}\u0001`
}

/** What a key finds: the term, and whether its name begins with a capital. */
interface Indexed<T> {
  readonly value: T
  readonly capital: boolean
}

interface Word {
  readonly word: string
  readonly start: number
  readonly end: number
}

/** The words of text already made `plain`, where each starts and ends. */
function wordsOf(text: string): Word[] {
  return [...text.matchAll(WORD)].map(match => ({
    word: match[0],
    start: match.index,
    end: match.index + match[0].length
  }))
}

/** The gaps between consecutive words, or null when one crosses a line. */
function gapsOf(text: string, words: readonly Word[]): string[] | null {
  const gaps: string[] = []
  for (let k = 1; k < words.length; k++) {
    const gap = gapOf(text.slice(words[k - 1]?.end, words[k]?.start))
    if (gap === null) return null
    gaps.push(gap)
  }
  return gaps
}

const capitalised = (word: string): boolean => /^\p{Lu}/u.test(word)

/**
 * A finder over these terms. The first term given a name keeps it, so list
 * the meaning a shared name should have first. The index is built once, on
 * the first message.
 */
export function createTermFinder<T>(
  terms: () => Iterable<Term<T>>,
  options: TermFinderOptions = {}
): (text: string) => FoundTerm<T>[] {
  const { max = 5, maxWords = 6, minLength = 3, matchCase = 'single-word' } = options
  /** The key for words and the gaps between them (one fewer gap than words). */
  const keyOf = (words: readonly string[], gaps: readonly string[]): string => {
    const key = words.map((word, k) => (k === 0 ? word : `${gaps[k - 1] ?? ' '}${word}`)).join('')
    return matchCase === 'always' ? key : key.toLowerCase()
  }
  /** Each name's keys: as written, and without the punctuation between its words. */
  let index: Map<string, Indexed<T>> | null = null
  const build = (): Map<string, Indexed<T>> => {
    const built = new Map<string, Indexed<T>>()
    const aliases: [string, Indexed<T>][] = []
    for (const term of terms()) {
      // A name wrapped over lines reads as one line.
      const name = plain(term.name).replace(/\s+/g, ' ')
      const found = wordsOf(name)
      const gaps = gapsOf(name, found)
      if (found.length === 0 || found.length > maxWords || gaps === null) continue
      const words = found.map(w => w.word)
      const entry: Indexed<T> = { value: term.value, capital: capitalised(words[0] ?? '') }
      const key = keyOf(words, gaps)
      if (!built.has(key)) built.set(key, entry)
      // Without its punctuation, as chat often types it ("warden ember-born").
      aliases.push([keyOf(words, []), entry])
    }
    // After every name as written, so no name is shadowed by another's alias.
    for (const [key, entry] of aliases) if (!built.has(key)) built.set(key, entry)
    return built
  }

  return text => {
    index ??= build()
    const read = plain(text)
    const words = wordsOf(read)
    const found: FoundTerm<T>[] = []
    const seen = new Set<T>()
    let i = 0
    while (i < words.length && found.length < max) {
      let length = Math.min(maxWords, words.length - i)
      for (; length >= 1; length--) {
        const span = words.slice(i, i + length)
        const first = span[0]
        const last = span[span.length - 1]
        if (!first || !last) continue
        // A name spans only the punctuation it has itself, and never a line:
        // "the reactor. Overload it" names neither.
        const gaps = gapsOf(read, span)
        if (gaps === null) continue
        if (length === 1 && first.word.replace(/'s$/i, '').length < minLength) continue
        const named = span.map(w => w.word)
        // A possessive names its term: "the Mech's chassis" finds "Mech".
        const hit =
          index.get(keyOf(named, gaps)) ??
          index.get(keyOf([...named.slice(0, -1), last.word.replace(/'s$/i, '')], gaps))
        if (hit === undefined) continue
        // A capitalised one-word name is the book's term only where the message capitalises it too.
        if (length === 1 && hit.capital && !capitalised(first.word)) continue
        const { value } = hit
        if (!seen.has(value)) {
          seen.add(value)
          found.push({ value, matched: text.slice(first.start, last.end) })
        }
        break
      }
      i += Math.max(length, 1)
    }
    return found
  }
}
