import { isSlug } from './slug'

/** A game the family knows by id, e.g. for Kith's game typeahead. */
export interface GameEntry {
  readonly id: string
  readonly name: string
  /** Its SRD site, if it has one. */
  readonly site?: string
  /** Other names people type: "SU", "DH". */
  readonly aliases?: readonly string[]
}

export interface GameRegistry {
  get(id: string): GameEntry | undefined
  list(): readonly GameEntry[]
  /** Games whose name, id or alias starts a word with `query`, case-insensitive, best first. */
  search(query: string): readonly GameEntry[]
}

/** Builds a registry; throws on a duplicate or malformed id. */
export function createRegistry(entries: readonly GameEntry[]): GameRegistry {
  const byId = new Map<string, GameEntry>()
  for (const entry of entries) {
    if (!isSlug(entry.id)) throw new TypeError(`Game id "${entry.id}" is not a slug`)
    if (byId.has(entry.id)) throw new TypeError(`Game id "${entry.id}" is registered twice`)
    byId.set(entry.id, entry)
  }
  const sorted = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
  const words = (entry: GameEntry): string[] =>
    [entry.name, entry.id, ...(entry.aliases ?? [])].flatMap(text =>
      text.toLowerCase().split(/[\s-]+/)
    )
  return {
    get: id => byId.get(id),
    list: () => sorted,
    search(query) {
      const q = query.trim().toLowerCase()
      if (q === '') return sorted
      const exact = sorted.filter(entry => entry.name.toLowerCase().startsWith(q))
      const rest = sorted.filter(
        entry => !exact.includes(entry) && words(entry).some(word => word.startsWith(q))
      )
      return [...exact, ...rest]
    }
  }
}
