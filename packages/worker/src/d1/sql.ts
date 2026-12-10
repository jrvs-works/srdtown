/**
 * The slice of D1 the kit's server code uses. Typed here rather than from
 * `@cloudflare/workers-types`, so a test hands in `bun:sqlite`
 * (`@srdtown/worker/d1/testing`) and a site's D1 binding fits as it is.
 */

export type SqlValue = string | number | null

/** Queries with bound values, every one awaited. */
export interface Sql {
  run(query: string, ...bindings: SqlValue[]): Promise<void>
  first<Row>(query: string, ...bindings: SqlValue[]): Promise<Row | null>
  all<Row>(query: string, ...bindings: SqlValue[]): Promise<Row[]>
}

/** One prepared statement, bound or not: D1's own shape. */
export interface D1Statement {
  bind(...values: unknown[]): D1Statement
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
  run(): Promise<unknown>
}

/** The slice of a D1 binding the kit uses. */
export interface D1Like {
  prepare(query: string): D1Statement
  /** Every statement in one transaction: all or none. */
  batch(statements: D1Statement[]): Promise<unknown[]>
}

/** A D1 binding as {@link Sql}. */
export function d1Sql(db: Pick<D1Like, 'prepare'>): Sql {
  return {
    async run(query, ...bindings) {
      await db
        .prepare(query)
        .bind(...bindings)
        .run()
    },
    first: <Row>(query: string, ...bindings: SqlValue[]) =>
      db
        .prepare(query)
        .bind(...bindings)
        .first<Row>(),
    async all<Row>(query: string, ...bindings: SqlValue[]) {
      const { results } = await db
        .prepare(query)
        .bind(...bindings)
        .all<Row>()
      return results
    }
  }
}

/** A JSON column, or `null` when it does not parse: a broken row reads as a missing one. */
export function parseJson<T>(text: unknown): T | null {
  if (typeof text !== 'string') return null
  try {
    return JSON.parse(text) as T
  } catch {
    return null
  }
}
