/**
 * `GET /api/info.json`: what a product says about itself to the rest of the
 * family. Kith, Vellum and jrvs.works read it publicly, so it is CORS-open
 * and holds nothing private. `srdTown.compat` is the contract version: it
 * moves only when a shared shape changes (additive is minor, a removed or
 * retyped field is major), so either side can refuse a mismatch instead of
 * failing silently.
 */

import type { GameConfig } from '@srdtown/core'

/** Where every product serves it. */
export const INFO_PATH = '/api/info.json'

/**
 * The contract version this release of SRD.town speaks: the shapes of
 * `/api/info.json`, `Source`, `Identity` and the table and character
 * contracts. Bump the minor for an addition, the major for a removal.
 */
export const COMPAT_VERSION = '1.0'

export interface ApiInfo {
  /** The product's canonical origin: `https://site.example`. */
  site: string
  /** The product's name. */
  name: string
  /** The game it serves, when it is an SRD site. */
  game?: { id: string; name: string } | undefined
  /** Its dataset API, when it has one. */
  api?: { version: number; path: string } | undefined
  /** SRD editions served, oldest first. */
  editions?: string[] | undefined
  /** The deployed commit, when known. */
  release?: string | undefined
  /** Whether the product is up: `ok`, or `degraded`. */
  status: 'ok' | 'degraded'
  srdTown: { compat: string }
}

export interface ApiInfoInput {
  site: string
  name: string
  game?: GameConfig | undefined
  api?: { version: number; path: string } | undefined
  release?: string | undefined
  status?: ApiInfo['status'] | undefined
}

/** The info a product serves, from its game config where it has one. */
export function apiInfo(input: ApiInfoInput): ApiInfo {
  const info: ApiInfo = {
    site: input.site.replace(/\/$/, ''),
    name: input.name,
    status: input.status ?? 'ok',
    srdTown: { compat: COMPAT_VERSION }
  }
  if (input.game) {
    info.game = { id: input.game.id, name: input.game.name }
    info.editions = input.game.editions.map(edition => edition.version)
  }
  if (input.api) info.api = input.api
  if (input.release) info.release = input.release
  return info
}

/** The answer for `/api/info.json`: CORS-open, cached a minute, `405` for anything but a read. */
export function infoResponse(request: Request, info: ApiInfo): Response {
  const cors = { 'access-control-allow-origin': '*' }
  if (request.method === 'OPTIONS')
    return new Response(null, {
      status: 204,
      headers: { ...cors, 'access-control-allow-methods': 'GET, HEAD' }
    })
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return new Response(null, { status: 405, headers: { ...cors, allow: 'GET, HEAD' } })
  return new Response(request.method === 'HEAD' ? null : `${JSON.stringify(info, null, 2)}\n`, {
    headers: {
      ...cors,
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=60'
    }
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A fetched body as {@link ApiInfo}, or `null` when it is not one. Unknown fields are dropped. */
export function parseApiInfo(value: unknown): ApiInfo | null {
  if (!isRecord(value)) return null
  const { site, name, status, srdTown, game, api, editions, release } = value
  if (typeof site !== 'string' || typeof name !== 'string') return null
  if (typeof status !== 'string') return null
  if (!isRecord(srdTown) || typeof srdTown.compat !== 'string') return null
  // A status a later minor adds reads as `degraded`: not `ok`, but not broken.
  const known: ApiInfo['status'] = status === 'ok' ? 'ok' : 'degraded'
  const info: ApiInfo = { site, name, status: known, srdTown: { compat: srdTown.compat } }
  if (isRecord(game) && typeof game.id === 'string' && typeof game.name === 'string')
    info.game = { id: game.id, name: game.name }
  if (isRecord(api) && typeof api.version === 'number' && typeof api.path === 'string')
    info.api = { version: api.version, path: api.path }
  if (Array.isArray(editions) && editions.every(e => typeof e === 'string'))
    info.editions = editions as string[]
  if (typeof release === 'string') info.release = release
  return info
}

function parseVersion(version: string): [number, number] | null {
  const match = /^(\d+)\.(\d+)$/.exec(version)
  return match ? [Number(match[1]), Number(match[2])] : null
}

/**
 * Whether a product speaking `theirs` can be read by code built for `ours`:
 * the same major. A minor only adds optional fields, so either side may be
 * ahead, and a reader treats what a newer minor added as absent.
 */
export function isCompatible(theirs: string, ours: string = COMPAT_VERSION): boolean {
  const a = parseVersion(theirs)
  const b = parseVersion(ours)
  return a !== null && b !== null && a[0] === b[0]
}

export type InfoCheck =
  | { ok: true; info: ApiInfo }
  | { ok: false; reason: 'unreachable' | 'malformed' | 'incompatible'; info?: ApiInfo }

/**
 * Reads another product's info and says whether it can be used. `fetcher` is
 * a service binding or `globalThis`; nothing here throws.
 */
export async function readInfo(
  origin: string,
  fetcher: { fetch(input: string, init?: RequestInit): Promise<Response> } = globalThis,
  timeoutMs = 5_000
): Promise<InfoCheck> {
  let res: Response
  try {
    res = await fetcher.fetch(`${origin.replace(/\/$/, '')}${INFO_PATH}`, {
      signal: AbortSignal.timeout(timeoutMs)
    })
  } catch {
    // Offline, refused or out of time.
    return { ok: false, reason: 'unreachable' }
  }
  if (!res.ok) return { ok: false, reason: 'unreachable' }
  let body: unknown
  try {
    body = await res.json()
  } catch {
    // Up, but not answering JSON (a single-page app's index.html).
    return { ok: false, reason: 'malformed' }
  }
  const info = parseApiInfo(body)
  if (info === null) return { ok: false, reason: 'malformed' }
  if (!isCompatible(info.srdTown.compat)) return { ok: false, reason: 'incompatible', info }
  return { ok: true, info }
}
