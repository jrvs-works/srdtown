/** Which extract file is which book, matched by file name so a new edition needs no code change. */
export interface BookSpec {
  /** The label hits and verdicts cite: "Core Book". */
  readonly id: string
  /** Matches the extract's file name: `/^example core rules/i`. */
  readonly file: RegExp
}

/** A number that is a word of its own ("2", "2.0a", not the 6 in "3d6"); `_` separates. */
const START = '(?<![\\p{L}\\p{N}.])'
const END = '(?![\\p{L}\\p{N}])'
const DOTTED = new RegExp(`${START}\\d+(?:\\.\\d+)+\\p{L}?${END}`, 'u')
const PLAIN = new RegExp(`${START}\\d+\\p{L}?${END}`, 'gu')
const YEAR = /^(19|20)\d\d$/

/**
 * The edition number in a file name: its first dotted number ("2.0", "2.0a"), else its first
 * plain number that is not a year ("Core 2", "SRD_2_2026_08_25"). A year is never the edition.
 */
function versionOf(file: string): string | undefined {
  const name = file.replace(/\.(txt|pdf)$/i, '').replace(/_/g, ' ')
  const dotted = DOTTED.exec(name)?.[0]
  return dotted ?? [...name.matchAll(PLAIN)].map(match => match[0]).find(n => !YEAR.test(n))
}

/**
 * For each spec, the latest matching file in `files`: the highest edition number in its name
 * ("2.10" outranks "2.9", "2.0a" outranks "2.0", and any numbered file outranks one with none). Books with no file
 * are left out. A spec's pattern must not also match a companion file (the book's errata, say).
 */
export function pickLatest<T extends BookSpec>(
  specs: readonly T[],
  files: readonly string[]
): Map<T, string> {
  const newestFirst = (a: string, b: string): number => {
    const va = versionOf(a)
    const vb = versionOf(b)
    if (va === undefined || vb === undefined) {
      if (va !== vb) return va === undefined ? 1 : -1
      return b.localeCompare(a)
    }
    return vb.localeCompare(va, undefined, { numeric: true }) || b.localeCompare(a)
  }
  const picked = new Map<T, string>()
  for (const spec of specs) {
    // A stateless copy: a global or sticky pattern would carry lastIndex between names.
    const pattern = new RegExp(spec.file.source, spec.file.flags.replace(/[gy]/g, ''))
    const latest = files.filter(file => pattern.test(file)).sort(newestFirst)[0]
    if (latest !== undefined) picked.set(spec, latest)
  }
  return picked
}
