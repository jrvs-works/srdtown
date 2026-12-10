// A link's rel, shared by the elements that can open a new tab. Not a public entry.

/** A link's rel: the caller's, with `noopener` added when it opens a new tab. */
export function relFor(rel: string | undefined, target: string | undefined): string | undefined {
  if (target?.toLowerCase() !== '_blank') return rel
  const words = (rel ?? '').split(/\s+/).filter(word => word !== '')
  const has = words.some(word => word.toLowerCase() === 'noopener')
  return has ? words.join(' ') : [...words, 'noopener'].join(' ')
}
