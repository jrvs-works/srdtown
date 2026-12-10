/**
 * The terms a chat message names: what a "Look up" message menu answers with.
 *
 * Names match whole words, longest first, so "Reactor Overload" wins over
 * "Reactor". Chat is full of ordinary words that are also game terms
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

/** Curly apostrophes read as straight ones, in names and in messages. */
const plain = (text: string): string => text.replace(/[‘’]/g, "'")

interface Word {
  readonly word: string
  readonly start: number
  readonly end: number
}

function wordsOf(text: string): Word[] {
  return [...plain(text).matchAll(WORD)].map(match => ({
    word: match[0],
    start: match.index,
    end: match.index + match[0].length
  }))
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
  const keyOf = (words: readonly string[]): string => {
    const key = words.join(' ')
    return matchCase === 'always' ? key : key.toLowerCase()
  }
  /** Each key's value, and whether its name begins with a capital. */
  let index: Map<string, { value: T; capital: boolean }> | null = null
  const build = (): Map<string, { value: T; capital: boolean }> => {
    const built = new Map<string, { value: T; capital: boolean }>()
    for (const term of terms()) {
      const words = wordsOf(term.name).map(w => w.word)
      if (words.length === 0 || words.length > maxWords) continue
      const key = keyOf(words)
      if (!built.has(key)) {
        built.set(key, { value: term.value, capital: capitalised(words[0] ?? '') })
      }
    }
    return built
  }

  return text => {
    index ??= build()
    const words = wordsOf(text)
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
        // A name never spans punctuation or a line: "the reactor. Overload it" names neither.
        if (
          span.some((w, k) => k > 0 && !/^[^\S\n]+$/.test(text.slice(span[k - 1]?.end, w.start)))
        ) {
          continue
        }
        if (length === 1 && first.word.replace(/'s$/i, '').length < minLength) continue
        const named = span.map(w => w.word)
        // A possessive names its term: "the Mech's chassis" finds "Mech".
        const hit =
          index.get(keyOf(named)) ??
          index.get(keyOf([...named.slice(0, -1), last.word.replace(/'s$/i, '')]))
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
