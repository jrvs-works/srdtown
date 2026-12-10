/**
 * Typographic folding: curly quotes, dashes, ligatures, subscript digits, soft hyphens and odd
 * spaces become their plain forms. Both sides of every comparison go through it, so a change it
 * erases (a straight quote made curly) never reads as a difference.
 *
 * Fidelity hashes are taken over this fold, so changing it re-opens every verdict a site has
 * locked: widen `joinWraps` (search only) instead where that is enough.
 */
export function fold(text: string): string {
  return text
    .normalize('NFC')
    .replace(/\u00ad/g, '')
    .replace(/[\u00a0\u2009\u202f]/g, ' ')
    .replace(/[\u2019\u2018\u201b\u2032`]/g, "'")
    .replace(/[\u201c\u201d\u201e\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2212\u2012]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\ufb01/g, 'fi')
    .replace(/\ufb02/g, 'fl')
    .replace(/\ufb00/g, 'ff')
    .replace(/\ufb03/g, 'ffi')
    .replace(/\ufb04/g, 'ffl')
    .replace(/[\u2080-\u2089]/g, digit => String(digit.charCodeAt(0) - 0x2080))
    .replace(/\u00d7/g, 'x')
    .replace(/\u2022/g, ' ')
}

/** Every run of whitespace as one space, trimmed. */
export function collapseSpace(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * A page's text on one line: folded, a word split at a line end joined ("compen-\nsate"), a
 * capitalised compound split at a line end kept hyphenated ("Wick-\nKeeper"), and whitespace
 * collapsed. A term then matches across a line break. A lower-case compound split at a line end
 * ("two-\nhanded") cannot be told from a split word, so it is joined too.
 */
export function joinWraps(text: string): string {
  // Joined before folding: only a hyphen (ASCII, Unicode or soft) splits a word. A dash at a line
  // end (folded to '-' later) stays a dash between two words, and so does a spaced hyphen.
  return collapseSpace(
    fold(
      text
        .replace(/\r\n?/g, '\n')
        .replace(/[\u2010\u2011]/g, '-')
        .replace(/(\p{Ll})[-\u00ad][ \t]*\n[ \t]*(\p{Ll})/gu, '$1$2')
        .replace(/(\S)-[ \t]*\n[ \t]*(?=\S)/g, '$1-')
    )
  )
}
