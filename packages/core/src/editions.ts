import type { Edition } from './config'
import { SLUG_PATTERN, slugify } from './slug'

/** One edition's data: its `Edition` and each collection's rows, current or frozen. */
export interface EditionData {
  readonly edition: Edition
  readonly current: boolean
  /** A collection's rows; one the edition lacks (added later) reads as empty. */
  all(collection: string): readonly unknown[]
}

/** A frozen edition as a site commits it: its `Edition` and every collection as it was. */
export interface Snapshot {
  readonly edition: Edition
  readonly collections: Readonly<Record<string, readonly unknown[]>>
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Every problem with a snapshot's shape, or an empty list. */
export function snapshotProblems(raw: unknown): string[] {
  if (!isObject(raw)) return ['not an object']
  const problems: string[] = []
  const { edition, collections } = raw
  if (!isObject(edition)) problems.push('edition is not an object')
  else {
    if (typeof edition.version !== 'string') problems.push('edition.version is not a string')
    if (typeof edition.date !== 'string' || !ISO_DATE.test(edition.date)) {
      problems.push('edition.date is not an ISO date')
    }
    if (!Array.isArray(edition.books)) problems.push('edition.books is not a list')
    if (!Array.isArray(edition.errata)) problems.push('edition.errata is not a list')
  }
  if (!isObject(collections)) problems.push('collections is not an object')
  else {
    for (const [name, rows] of Object.entries(collections)) {
      if (!Array.isArray(rows)) problems.push(`collections.${name} is not a list`)
    }
  }
  return problems
}

/** A frozen edition's reader. Throws when the snapshot is malformed. */
export function fromSnapshot(raw: unknown): EditionData {
  const problems = snapshotProblems(raw)
  if (problems.length > 0) throw new TypeError(`Bad snapshot: ${problems.join('; ')}`)
  const snapshot = raw as Snapshot
  return {
    edition: snapshot.edition,
    current: false,
    all: collection =>
      Object.hasOwn(snapshot.collections, collection)
        ? (snapshot.collections[collection] ?? [])
        : []
  }
}

/** What a site freezes when a new edition replaces the current one. */
export function snapshotOf(
  edition: Edition,
  collections: readonly string[],
  all: (collection: string) => readonly unknown[]
): Snapshot {
  return { edition, collections: Object.fromEntries(collections.map(c => [c, all(c)])) }
}

/**
 * Every edition, oldest first, with the current one last. A frozen copy of the current version is
 * dropped, so re-freezing before a release does not list it twice, and so is a second frozen copy
 * of any version.
 */
export function orderEditions(frozen: readonly EditionData[], current: EditionData): EditionData[] {
  const versions = new Set([current.edition.version])
  const past = frozen
    .filter(data => {
      if (versions.has(data.edition.version)) return false
      versions.add(data.edition.version)
      return true
    })
    .sort((a, b) => a.edition.date.localeCompare(b.edition.date))
  return [...past, current]
}

/** Each edition beside the one before it, oldest pair first. */
export function editionPairs(
  list: readonly EditionData[]
): { before: EditionData; after: EditionData }[] {
  return list.slice(1).flatMap((after, i) => {
    const before = list[i]
    return before ? [{ before, after }] : []
  })
}

/** One leaf that differs: `path` reads like `features[Rampage].text`. */
export interface FieldChange {
  readonly path: string
  readonly before?: string
  readonly after?: string
}

export interface EntityRef {
  readonly slug: string
  readonly name: string
}

export interface EntityChange extends EntityRef {
  readonly fields: readonly FieldChange[]
}

export interface CollectionDiff {
  readonly collection: string
  readonly added: readonly EntityRef[]
  readonly removed: readonly EntityRef[]
  readonly changed: readonly EntityChange[]
}

/** How diffs read entities. */
export interface DiffOptions {
  /**
   * Top-level keys left out of the comparison. Default `source`: every entity's book changes with
   * the edition, and pages move when anything before them does.
   */
  readonly ignore?: readonly string[]
}

const DEFAULT_IGNORE = ['source']

/**
 * An entity's leaves as `path -> text`. In a list of objects, one whose name no other shares keys
 * by name, so a reorder is not a change; a list of plain values reads as one comma-joined leaf.
 */
export function flatten(value: unknown, options: DiffOptions = {}): Map<string, string> {
  const ignore = new Set(options.ignore ?? DEFAULT_IGNORE)
  const out = new Map<string, string>()
  const walk = (node: unknown, path: string): void => {
    if (node === undefined || node === null) return
    if (Array.isArray(node)) {
      if (node.every(v => typeof v !== 'object' || v === null)) {
        // Plain values read as one leaf; quoted when a comma or an empty value would blur them.
        const plain = node.map(v => String(v))
        const clear = plain.every(v => v !== '' && !v.includes(','))
        out.set(path, clear ? plain.join(', ') : JSON.stringify(node))
        return
      }
      // An element keys by its name when no other element shares it, so a reorder is no change.
      const names = node.map(v => (isObject(v) && typeof v.name === 'string' ? v.name : undefined))
      node.forEach((child, i) => {
        const name = names[i]
        const unique = name !== undefined && names.indexOf(name) === names.lastIndexOf(name)
        walk(child, `${path}[${unique ? name : i}]`)
      })
      return
    }
    if (isObject(node)) {
      for (const [key, child] of Object.entries(node)) {
        if (!path && ignore.has(key)) continue
        walk(child, path ? `${path}.${key}` : key)
      }
      return
    }
    out.set(path, String(node))
  }
  walk(value, '')
  return out
}

/** Every leaf that differs between two versions of one entity, in the newer one's order. */
export function diffEntity(
  before: unknown,
  after: unknown,
  options: DiffOptions = {}
): FieldChange[] {
  const a = flatten(before, options)
  const b = flatten(after, options)
  const changes: FieldChange[] = []
  for (const [path, value] of b) {
    const old = a.get(path)
    if (old === undefined) changes.push({ path, after: value })
    else if (old !== value) changes.push({ path, before: old, after: value })
  }
  for (const [path, value] of a) if (!b.has(path)) changes.push({ path, before: value })
  return changes
}

/** A row's slug (its `slug`, else its slugified `name`) and name, or undefined for neither. */
const refOf = (row: unknown): EntityRef | undefined => {
  if (!isObject(row)) return undefined
  const name = typeof row.name === 'string' && row.name !== '' ? row.name : undefined
  const slug = typeof row.slug === 'string' && row.slug !== '' ? row.slug : name && slugify(name)
  return slug ? { slug, name: name ?? slug } : undefined
}

/**
 * One collection's differences, matching entities by slug (a published slug stays; a row with none
 * goes by its slugified name): added, removed, and changed with their fields. Rows with neither are
 * left out; rows sharing a slug are matched in order (`findSlugCollisions` reports them).
 */
export function diffCollection(
  collection: string,
  before: readonly unknown[],
  after: readonly unknown[],
  options: DiffOptions = {}
): CollectionDiff {
  const index = (rows: readonly unknown[]): Map<string, unknown> => {
    const map = new Map<string, unknown>()
    for (const row of rows) {
      const ref = refOf(row)
      if (!ref) continue
      let key = ref.slug
      for (let n = 2; map.has(key); n++) key = `${ref.slug}#${n}`
      map.set(key, row)
    }
    return map
  }
  const old = index(before)
  const now = index(after)
  const added: EntityRef[] = []
  const changed: EntityChange[] = []
  for (const [slug, row] of now) {
    const ref = { ...(refOf(row) ?? { name: slug }), slug }
    if (!old.has(slug)) {
      added.push(ref)
      continue
    }
    const fields = diffEntity(old.get(slug), row, options)
    if (fields.length > 0) changed.push({ ...ref, fields })
  }
  const removed = [...old]
    .filter(([slug]) => !now.has(slug))
    .map(([slug, row]) => ({ ...(refOf(row) ?? { name: slug }), slug }))
  return { collection, added, removed, changed }
}

/** Every collection that differs between two editions, in the order `collections` lists them. */
export function diffEditions(
  before: EditionData,
  after: EditionData,
  collections: readonly string[],
  options: DiffOptions = {}
): CollectionDiff[] {
  return collections
    .map(c => diffCollection(c, before.all(c), after.all(c), options))
    .filter(d => d.added.length + d.removed.length + d.changed.length > 0)
}

export interface WordOp {
  readonly op: '=' | '-' | '+'
  readonly text: string
}

/**
 * A word-level diff of two texts (longest common subsequence over words and the spaces between
 * them), merged into runs. Rules text is short, so the quadratic table stays small.
 */
export function wordDiff(before: string, after: string): WordOp[] {
  // Words and the spaces between them are separate tokens, so a word matches wherever it sits.
  const words = (text: string): string[] => text.match(/\S+|\s+/g) ?? []
  const a = words(before)
  const b = words(after)
  const n = a.length
  const m = b.length
  const table = new Uint32Array((n + 1) * (m + 1))
  const lcs = (i: number, j: number): number => table[i * (m + 1) + j] ?? 0
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * (m + 1) + j] =
        a[i] === b[j] ? lcs(i + 1, j + 1) + 1 : Math.max(lcs(i + 1, j), lcs(i, j + 1))
    }
  }
  const ops: { op: WordOp['op']; text: string }[] = []
  const push = (op: WordOp['op'], text: string): void => {
    const last = ops.at(-1)
    if (last && last.op === op) last.text += text
    else ops.push({ op, text })
  }
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push('=', a[i] ?? '')
      i++
      j++
    } else if (lcs(i + 1, j) >= lcs(i, j + 1)) push('-', a[i++] ?? '')
    else push('+', b[j++] ?? '')
  }
  while (i < n) push('-', a[i++] ?? '')
  while (j < m) push('+', b[j++] ?? '')
  return tidyRuns(ops)
}

/**
 * Reads a change as whole phrases: a run of spaces kept between two changes joins them, and each
 * block of changes reads as its removed words, then its added ones. So "gain" -> "roll with" is
 * one removal and one addition, not three runs split by the space they share.
 */
function tidyRuns(ops: readonly { op: WordOp['op']; text: string }[]): WordOp[] {
  const out: WordOp[] = []
  let removed = ''
  let added = ''
  const flush = (): void => {
    if (removed) out.push({ op: '-', text: removed })
    if (added) out.push({ op: '+', text: added })
    removed = ''
    added = ''
  }
  ops.forEach((run, k) => {
    const before = ops[k - 1]
    const after = ops[k + 1]
    // Only between a removal and an addition: a space between two removals is no added text.
    const between =
      before !== undefined &&
      before.op !== '=' &&
      after !== undefined &&
      after.op !== '=' &&
      (before.op !== after.op || (removed !== '' && added !== ''))
    const bridge = run.op === '=' && /^[ \t]+$/.test(run.text) && between
    if (run.op === '-' || bridge) removed += run.text
    if (run.op === '+' || bridge) added += run.text
    if (run.op === '=' && !bridge) {
      flush()
      const last = out.at(-1)
      if (last?.op === '=') out[out.length - 1] = { op: '=', text: last.text + run.text }
      else out.push({ op: '=', text: run.text })
    }
  })
  flush()
  return out
}

/** An official errata document. */
export interface ErrataSource {
  /** A slug. */
  readonly id: string
  readonly title: string
  /** The book it corrects. */
  readonly corrects: string
  /** ISO date, e.g. "2026-08-25". */
  readonly date: string
  readonly url: string
}

/**
 * One correction, mapped to the entity it touches. Errata are often not open content, so the note
 * is the site's own words, never the errata's text.
 */
export interface ErrataEntry {
  /** An `ErrataSource` id. */
  readonly errata: string
  readonly collection: string
  readonly slug: string
  /** `in-srd`: the SRD carries the correction. `not-in-srd`: it does not, and the data follows the SRD. */
  readonly status: 'in-srd' | 'not-in-srd'
  readonly note: string
}

/** A site's errata ledger. */
export interface ErrataLedger {
  readonly about: string
  readonly sources: readonly ErrataSource[]
  readonly entries: readonly ErrataEntry[]
}

/** Every problem with a ledger's shape, or an empty list. */
export function errataLedgerProblems(raw: unknown): string[] {
  if (!isObject(raw)) return ['not an object']
  const problems: string[] = []
  if (typeof raw.about !== 'string') problems.push('about is not a string')
  if (!Array.isArray(raw.sources)) problems.push('sources is not a list')
  else {
    const ids = new Set<unknown>()
    raw.sources.forEach((source, i) => {
      const at = `sources[${i}]`
      if (!isObject(source)) {
        problems.push(`${at} is not an object`)
        return
      }
      if (typeof source.id !== 'string' || !SLUG_PATTERN.test(source.id)) {
        problems.push(`${at}.id is not a slug`)
      } else if (ids.has(source.id)) problems.push(`${at}.id "${source.id}" is listed twice`)
      ids.add(source.id)
      for (const key of ['title', 'corrects'] as const) {
        if (typeof source[key] !== 'string') problems.push(`${at}.${key} is not a string`)
      }
      if (typeof source.date !== 'string' || !ISO_DATE.test(source.date)) {
        problems.push(`${at}.date is not an ISO date`)
      }
      if (typeof source.url !== 'string' || !URL.canParse(source.url)) {
        problems.push(`${at}.url is not a URL`)
      }
    })
  }
  if (!Array.isArray(raw.entries)) problems.push('entries is not a list')
  else {
    const seen = new Set<string>()
    raw.entries.forEach((entry, i) => {
      const at = `entries[${i}]`
      if (!isObject(entry)) {
        problems.push(`${at} is not an object`)
        return
      }
      for (const key of ['errata', 'collection', 'slug'] as const) {
        if (typeof entry[key] !== 'string' || !SLUG_PATTERN.test(entry[key])) {
          problems.push(`${at}.${key} is not a slug`)
        }
      }
      if (entry.status !== 'in-srd' && entry.status !== 'not-in-srd') {
        problems.push(`${at}.status is not in-srd or not-in-srd`)
      }
      if (typeof entry.note !== 'string' || entry.note.trim() === '') {
        problems.push(`${at}.note is empty`)
      }
      const key = JSON.stringify([entry.errata, entry.collection, entry.slug])
      if (seen.has(key)) problems.push(`${at} repeats an earlier entry`)
      seen.add(key)
    })
  }
  return problems
}

/** Checks a ledger and returns it; throws a `TypeError` naming every problem. */
export function parseErrataLedger(raw: unknown): ErrataLedger {
  const problems = errataLedgerProblems(raw)
  if (problems.length > 0) throw new TypeError(`Bad errata ledger: ${problems.join('; ')}`)
  return raw as ErrataLedger
}

/** The corrections for one entity, newest errata first, each with its source. */
export function errataFor(
  ledger: ErrataLedger,
  collection: string,
  slug: string
): { entry: ErrataEntry; source: ErrataSource }[] {
  return ledger.entries
    .filter(entry => entry.collection === collection && entry.slug === slug)
    .flatMap(entry => {
      const source = ledger.sources.find(s => s.id === entry.errata)
      return source ? [{ entry, source }] : []
    })
    .sort((a, b) => b.source.date.localeCompare(a.source.date))
}

/**
 * Entries whose errata source or entity does not exist. `exists` answers whether a collection
 * holds a slug.
 */
export function brokenErrata(
  ledger: ErrataLedger,
  exists: (collection: string, slug: string) => boolean
): string[] {
  const ids = new Set(ledger.sources.map(source => source.id))
  const broken: string[] = []
  for (const entry of ledger.entries) {
    if (!ids.has(entry.errata)) broken.push(`${entry.errata} (no such errata source)`)
    if (!exists(entry.collection, entry.slug)) {
      broken.push(`${entry.errata} -> ${entry.collection}/${entry.slug}`)
    }
  }
  return broken
}
