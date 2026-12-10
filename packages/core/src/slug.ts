/** Lowercase words joined by single hyphens: "bard", "rules-of-thumb", "mk-2". */
export const SLUG_PATTERN: RegExp = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** True when `value` is a well-formed slug. Links between entities use slugs, never ids. */
export function isSlug(value: unknown): value is string {
  return typeof value === 'string' && SLUG_PATTERN.test(value)
}

/**
 * Turns a display name into a slug: accents dropped, `&` read as "and", apostrophes removed,
 * everything else that is not a letter or digit becomes one hyphen.
 */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** The page address of one entity: `entityPath('classes', 'bard')` is `/classes/bard/`. */
export function entityPath(collection: string, slug: string): string {
  if (!isSlug(collection)) throw new TypeError(`Not a slug: collection "${collection}"`)
  if (!isSlug(slug)) throw new TypeError(`Not a slug: "${slug}"`)
  return `/${collection}/${slug}/`
}
