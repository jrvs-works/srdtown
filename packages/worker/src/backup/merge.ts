/**
 * Merging an import into what a player already has, without making a second
 * copy of anything. An entry whose content matches one already kept is
 * skipped; one whose id is taken by something else gets a new id, and the
 * remap says so, so links between imported entries can follow it.
 */

export interface ImportPlan<T> {
  /** Entries to create, with any new id already set. */
  create: T[]
  /** Entries already kept, by content. */
  skipped: number
  /** Old id → new id, for each entry whose id was taken (or that duplicated a kept one). */
  remap: Map<string, string>
}

export interface ImportPlanOptions<T> {
  /** An entry's id. */
  idOf(entry: T): string
  /** The entry with another id. */
  withId(entry: T, id: string): T
  /**
   * What makes two entries the same thing, ids aside. Default: the entry's
   * JSON without its `id` field, so pass one when the id lives elsewhere.
   */
  contentKey?: ((entry: T) => string) | undefined
  /** A fresh id. Default `crypto.randomUUID()`. */
  newId?: (() => string) | undefined
}

/** What importing `incoming` into `existing` creates, skips and renames. */
export function planImport<T>(
  existing: readonly T[],
  incoming: readonly T[],
  options: ImportPlanOptions<T>
): ImportPlan<T> {
  const newId = options.newId ?? (() => crypto.randomUUID())
  const key =
    options.contentKey ??
    ((entry: T) => JSON.stringify({ ...(entry as object), id: undefined }, sortedKeys))
  const kept = new Map<string, string>()
  for (const entry of existing) kept.set(key(entry), options.idOf(entry))
  const ids = new Set(existing.map(options.idOf))
  // Ids an earlier entry of this import kept: a later entry under the same id is a
  // different thing, and links to that id still mean the first.
  const claimed = new Set<string>()
  const plan: ImportPlan<T> = { create: [], skipped: 0, remap: new Map() }
  for (const entry of incoming) {
    const id = options.idOf(entry)
    const same = kept.get(key(entry))
    if (same !== undefined) {
      plan.skipped += 1
      if (same !== id) plan.remap.set(id, same)
      continue
    }
    let next = id
    if (ids.has(next)) {
      next = newId()
      if (!claimed.has(id)) plan.remap.set(id, next)
    }
    ids.add(next)
    claimed.add(id)
    kept.set(key(entry), next)
    plan.create.push(next === id ? entry : options.withId(entry, next))
  }
  return plan
}

/** A JSON replacer that writes object keys in order, so key order never makes two copies differ. */
function sortedKeys(_: string, value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}
