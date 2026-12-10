/** Where a string's text comes from: a book, maybe a booklet of a boxed set, maybe a page. */
export interface Anchor {
  readonly source: string
  readonly booklet?: string
  readonly page?: number
}

/** One string in a dataset that is prose or a printed name. */
export interface ProseItem {
  /** `file#entityId.path`: stable when rows are reordered or inserted. */
  readonly key: string
  readonly file: string
  readonly entityId: string
  readonly entityName: string
  /** Inside the entity: `.effects[0].text`. */
  readonly path: string
  /** The field the string sits in. */
  readonly field: string
  readonly kind: 'name' | 'prose'
  readonly text: string
  readonly anchors: readonly Anchor[]
  /** Under a field the dataset assembles itself rather than transcribes. */
  readonly structural: boolean
}

/** How `collectProse` reads a game's dataset. */
export interface CollectOptions {
  /** Keys whose values are never prose (ids, enums, references, urls), added to the defaults. */
  readonly skipKeys?: readonly string[]
  /** Keys whose strings are printed names, matched as whole words. Default: `name`. */
  readonly nameKeys?: readonly string[]
  /** Keys whose content the dataset writes itself; the strings under them are `structural`. */
  readonly structuralKeys?: readonly string[]
  /** An object's own citations, or undefined when it has none and inherits its parent's. */
  readonly anchorsOf?: (value: Readonly<Record<string, unknown>>) => Anchor[] | undefined
  /** A row's id. Default: its `slug`, then `id`, then its index. */
  readonly idOf?: (row: Readonly<Record<string, unknown>>, index: number) => string
  /** Skip an object (a stat line the site holds separately) and everything under it. */
  readonly skipObject?: (value: Readonly<Record<string, unknown>>) => boolean
}

type Row = Readonly<Record<string, unknown>>

/** `source` (a string, or a `{ book, page }` object) and `additionalSources`, as anchors. */
export function defaultAnchorsOf(value: Row): Anchor[] | undefined {
  const one = (raw: unknown): Anchor | undefined => {
    if (!raw || typeof raw !== 'object') return undefined
    const cite = raw as Row
    const source =
      typeof cite.source === 'string' ? cite.source : typeof cite.book === 'string' ? cite.book : ''
    if (!source) return undefined
    return {
      source,
      ...(typeof cite.booklet === 'string' ? { booklet: cite.booklet } : {}),
      ...(typeof cite.page === 'number' ? { page: cite.page } : {})
    }
  }
  const own =
    typeof value.source === 'string'
      ? one(value)
      : value.source && typeof value.source === 'object'
        ? one(value.source)
        : undefined
  if (!own) return undefined
  const extra = Array.isArray(value.additionalSources) ? value.additionalSources.map(one) : []
  return [own, ...extra.filter((anchor): anchor is Anchor => anchor !== undefined)]
}

const DEFAULT_SKIP = ['id', 'slug', 'source', 'additionalSources', 'page', 'type', 'kind']

/**
 * Every non-empty string in `files` (file name to its rows), in file then row order, each with
 * the citations of the nearest object above it that has its own. A key made only of a die range
 * ("1", "2-5", a roll table's row) keeps its table's field name.
 */
export function collectProse(
  files: Readonly<Record<string, readonly unknown[]>>,
  options: CollectOptions = {}
): ProseItem[] {
  const skip = new Set([...DEFAULT_SKIP, ...(options.skipKeys ?? [])])
  const names = new Set(options.nameKeys ?? ['name'])
  const structuralKeys = new Set(options.structuralKeys ?? [])
  const anchorsOf = options.anchorsOf ?? defaultAnchorsOf
  const idOf =
    options.idOf ??
    ((row: Row, index: number) =>
      typeof row.slug === 'string' ? row.slug : typeof row.id === 'string' ? row.id : String(index))
  const items: ProseItem[] = []
  type Base = Pick<ProseItem, 'file' | 'entityId' | 'entityName' | 'anchors'>
  const walk = (value: unknown, path: string, field: string, base: Base, structural: boolean) => {
    if (typeof value === 'string') {
      if (!value.trim()) return
      items.push({
        ...base,
        key: `${base.file}#${base.entityId}${path}`,
        path,
        field,
        kind: names.has(field) ? 'name' : 'prose',
        text: value,
        structural
      })
      return
    }
    if (Array.isArray(value)) {
      value.forEach((child, i) => {
        walk(child, `${path}[${i}]`, field, base, structural)
      })
      return
    }
    if (!value || typeof value !== 'object') return
    const object = value as Row
    if (options.skipObject?.(object)) return
    const own = anchorsOf(object)
    const here = own ? { ...base, anchors: own } : base
    for (const [key, child] of Object.entries(object)) {
      if (skip.has(key)) continue
      const tableRow = /^\d+(-\d+)?$/.test(key)
      walk(
        child,
        `${path}.${key}`,
        tableRow ? field : key,
        here,
        structural || structuralKeys.has(key)
      )
    }
  }
  for (const [file, rows] of Object.entries(files)) {
    rows.forEach((raw, index) => {
      if (!raw || typeof raw !== 'object') return
      const row = raw as Row
      const base: Base = {
        file,
        entityId: idOf(row, index),
        entityName: typeof row.name === 'string' ? row.name : '',
        anchors: anchorsOf(row) ?? []
      }
      if (options.skipObject?.(row)) return
      for (const [key, child] of Object.entries(row)) {
        if (skip.has(key)) continue
        walk(child, `.${key}`, key, base, structuralKeys.has(key))
      }
    })
  }
  const seen = new Set<string>()
  for (const item of items) {
    if (seen.has(item.key)) {
      throw new RangeError(`Two strings share the key "${item.key}": give each row a unique id`)
    }
    seen.add(item.key)
  }
  return items
}
