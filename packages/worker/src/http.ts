/** Small answers every Worker route gives the same way. */

/** A JSON answer that no cache keeps, with any cookies set. */
export function json(body: unknown, status = 200, cookies: readonly string[] = []): Response {
  const headers = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' })
  for (const c of cookies) headers.append('set-cookie', c)
  return new Response(JSON.stringify(body), { status, headers })
}

/** The error shape kit routes answer with a reason: `{ errorMessage }`. */
export function errorJson(status: number, errorMessage: string): Response {
  return json({ errorMessage }, status)
}

/** A `302` that no cache keeps, with any cookies set. */
export function redirect(location: string, cookies: readonly string[] = []): Response {
  const headers = new Headers({ location, 'cache-control': 'no-store' })
  for (const c of cookies) headers.append('set-cookie', c)
  return new Response(null, { status: 302, headers })
}

/** A cookie's value from the request, or `null`. */
export function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return value.join('=')
  }
  return null
}

export interface CookieOptions {
  /** Default `/`. */
  path?: string | undefined
  /** Default `true`. */
  httpOnly?: boolean | undefined
}

/** A `SameSite=Lax` cookie, `Secure` on https. A `maxAgeS` of 0 clears it. */
export function setCookie(
  url: URL,
  name: string,
  value: string,
  maxAgeS: number,
  options: CookieOptions = {}
): string {
  const secure = url.protocol === 'https:' ? '; Secure' : ''
  const httpOnly = (options.httpOnly ?? true) ? '; HttpOnly' : ''
  return `${name}=${value}; Path=${options.path ?? '/'}; Max-Age=${maxAgeS}${httpOnly}; SameSite=Lax${secure}`
}

/**
 * Whether a write comes from this site's own page. A POST, PUT or DELETE from
 * another origin is refused: the cookie alone must not act for anyone.
 */
export function sameOrigin(request: Request, url: URL = new URL(request.url)): boolean {
  return request.headers.get('origin') === url.origin
}

/**
 * `raw` as a path on this site, or `fallback`. Parsed as a browser would
 * (which drops tabs and newlines and reads `\` as `/`), so whatever names
 * another host is refused, and only the path, query and hash are kept.
 */
export function sitePath(raw: string | null | undefined, fallback: string): string {
  if (!raw?.startsWith('/')) return fallback
  const here = 'https://site.invalid'
  let parsed: URL
  try {
    parsed = new URL(raw, here)
  } catch {
    return fallback
  }
  // `/.//host` resolves to the pathname `//host`, which a browser reads as another host.
  if (parsed.origin !== here || /^\/[/\\]/.test(parsed.pathname)) return fallback
  return `${parsed.pathname}${parsed.search}${parsed.hash}`
}
