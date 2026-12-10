/**
 * Discord sign-in for a site's Worker: OAuth with PKCE (arctic), accounts and
 * sessions in D1 (`./store.ts`), the session in an HttpOnly cookie. Both SRD
 * sites ran their own copy of this; `createAuth` is that copy, configured.
 *
 *   - `GET  sign-in?to=`  → Discord; `to` is a path on this site, so the
 *     player comes back to the page they left.
 *   - `GET  callback`     → the account saved, a session opened, back to `to`.
 *     A round trip that did not finish lands there signed out, with the
 *     `failedMark` cookie (when configured) so the page can say so.
 *   - `GET  session`      → who is signed in ({@link SessionAnswer}), or 401.
 *   - `POST sign-out`     → the session closed.
 *   - `POST delete-account` → `removeAccount`, then the sign-in and every session.
 *
 * Opt-ins a site turns on in {@link AuthConfig}:
 *
 *   - `activity`: a Discord Activity's frame signs in through `GET activity`
 *     (the client id) and `POST activity {code}` (the Embedded App SDK's code
 *     traded for a session and Discord's access token). Discord shows the frame
 *     on discord.com, so its cookies are partitioned (CHIPS), and its POSTs
 *     count as the site's own.
 *   - `callbackOrigin` with `previewSuffix`: a preview build's round trip comes
 *     back through the one callback Discord lists, which hands the code on to
 *     the preview named in the state. The state is the browser's to write, so
 *     only a host the site alone can serve is ever handed a code: one DNS label
 *     followed by the site's own preview suffix.
 *   - `testSignIn`: `POST test-sign-in {email, password, flow}`, accounts with
 *     no Discord, for end-to-end tests. Never on in production.
 *
 * Every other route asks `identityOf` who is calling.
 */

import { Discord, generateCodeVerifier, generateState, OAuth2RequestError } from 'arctic'
import { json, readCookie, redirect, sameOrigin, setCookie, sitePath } from '../http'
import type { Sql } from '../d1/sql'
import { reportError } from '../errors/server'
import { base64urlJson, fromBase64urlJson, passwordHash, sha256Hex } from './crypto'
import type { Account } from './store'
import {
  accountIdOf,
  closeSession,
  forgetAccount,
  openSession,
  readSession,
  SESSION_MS,
  saveAccount,
  saveTestAccount,
  testAccountIdOf,
  testSecret
} from './store'

/** The sign-in's addresses. Matched with or without a closing slash. */
export interface AuthPaths {
  signIn: string
  callback: string
  session: string
  signOut: string
  deleteAccount: string
  /** The Discord Activity's sign-in (`AuthConfig.activity`); unnamed, `AUTH_PATHS.activity`. */
  activity?: string | undefined
  /** The test seam (`AuthConfig.testSignIn`); unnamed, `AUTH_PATHS.testSignIn`. */
  testSignIn?: string | undefined
}

/** Where the sign-in lives unless a site says otherwise: under `/auth/`, each ending in a slash. */
export const AUTH_PATHS: AuthPaths = {
  signIn: '/auth/sign-in/',
  callback: '/auth/callback/',
  session: '/auth/session/',
  signOut: '/auth/sign-out/',
  deleteAccount: '/auth/delete-account/',
  activity: '/auth/activity/',
  testSignIn: '/auth/test-sign-in/'
}

/** Who a Worker route's caller is. The family's Identity contract. */
export interface Identity {
  accountId: string
  /**
   * The Discord id; for a test account (no Discord), a stable stand-in, `test:`
   * and the SHA-256 of its email, which no Discord id can equal.
   */
  discordId: string
  name: string | null
  avatarUrl: string | null
  /** A Discord id `AuthConfig.adminIds` lists. */
  admin: boolean
}

/** What `session` answers when signed in. */
export interface SessionAnswer {
  /** The account's id. */
  account: string
  /** Who the account is to the site's rooms: {@link Identity.discordId}. */
  person: string
  /** Discord's display name and avatar, for the header. */
  name: string | null
  avatarUrl: string | null
}

export interface AuthConfig {
  /** The site's D1 database, as {@link Sql}. */
  sql: Sql
  /** The Discord application's OAuth client. Unset, sign-in answers 503. */
  discord?: { clientId: string; clientSecret: string } | undefined
  /** Prefix of the cookies: `su` gives `su_session` and `su_oauth`. */
  cookiePrefix: string
  /** Where a sign-in with no `to` lands. Default `/`. */
  frontDoor?: string | undefined
  /** Default {@link AUTH_PATHS}. */
  paths?: AuthPaths | undefined
  /** Default `identify` and `email`. Kith asks `identify` only. */
  scopes?: readonly string[] | undefined
  /** Comma-separated Discord ids that are admins (`ADMIN_DISCORD_IDS`). */
  adminIds?: string | undefined
  /**
   * A cookie the page's script reads after a failed sign-in (not HttpOnly),
   * holding `name=value`, e.g. `signin=failed`. Unset, nothing is marked.
   */
  failedMark?: string | undefined
  /**
   * Deletes everything the site keeps for the account before its sign-in
   * goes: `null` once done, or the answer that refuses the deletion.
   */
  removeAccount?: ((who: Identity) => Promise<Response | null>) | undefined
  /**
   * Let a first sign-in take over an account made ahead under its Discord
   * username (`waitingFor`). Off by default: a username can be given up and
   * claimed by someone else before its owner first signs in.
   */
  claimWaiting?: boolean | undefined
  /** Sign-in from the Discord Activity's frame (`paths.activity`). Needs `discord`. */
  activity?: boolean | undefined
  /**
   * Whose callback Discord returns to (`AUTH_CALLBACK_ORIGIN`), when it is not
   * this origin's: a preview build's round trip goes through it.
   */
  callbackOrigin?: string | undefined
  /**
   * The host suffix of the site's preview builds, beginning with `-` or `.`,
   * on a domain only the site can serve (`-su-srd.example.workers.dev`). A
   * callback hands a round trip on only to one DNS label followed by exactly this.
   */
  previewSuffix?: string | undefined
  /**
   * The test seam (`paths.testSignIn`): accounts by email and password, with
   * no Discord. Needs `TEST_SIGN_IN_SQL`'s columns. Never on in production.
   */
  testSignIn?: boolean | undefined
  now?: (() => number) | undefined
}

export interface Auth {
  /** The answer for a sign-in request, or `null` for a path that is not one. */
  handle(request: Request): Promise<Response | null>
  /** Who the request's session cookie signs in, or `null`. Mints nothing. */
  identityOf(request: Request): Promise<Identity | null>
}

const OAUTH_TTL_S = 10 * 60
const FAILED_TTL_S = 60
/** Between a preview's host and the random state, in a round trip handed on. */
const STATE_HOST = '~'
/** One DNS label: what may stand before a site's preview suffix. */
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/

/** Two strings compared in time that depends on their length alone. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** How a test account (no Discord) is named to the rooms. */
const TEST_SUBJECT = 'test:'

/** The Discord Activity's frame origin for this application. */
export const activityOrigin = (clientId: string): string => `https://${clientId}.discordsays.com`

/**
 * A cookie for the Activity's frame. Discord shows it on discord.com, so the
 * frame is a third party there: the browser keeps only a cookie that is
 * `SameSite=None`, `Secure` and `Partitioned` (CHIPS), kept for discord.com alone.
 */
const activityCookie = (name: string, value: string, maxAgeS: number): string =>
  `${name}=${value}; Path=/; Max-Age=${maxAgeS}; HttpOnly; SameSite=None; Secure; Partitioned`

/** The path with its closing slash, given or not. */
const withSlash = (path: string): string => `${path.replace(/\/$/, '')}/`

/** Discord's `/users/@me`, the fields read. */
export interface DiscordUser {
  id: string
  username: string
  global_name?: string | null
  discriminator?: string
  avatar?: string | null
  email?: string | null
}

/** Discord's CDN avatar, or the default one it draws for an account without. */
export function discordAvatar(user: DiscordUser): string {
  if (user.avatar)
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${user.avatar.startsWith('a_') ? 'gif' : 'png'}`
  const index =
    !user.discriminator || user.discriminator === '0'
      ? Number((BigInt(user.id) >> 22n) % 6n)
      : Number(user.discriminator) % 5
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`
}

interface OAuthCookie {
  state: string
  verifier: string
  to: string
}

/** Discord sign-in for one site. */
export function createAuth(config: AuthConfig): Auth {
  const given = config.paths ?? AUTH_PATHS
  // An opt-in a site turns on is answered at its default path when its own paths name none.
  const paths: AuthPaths = {
    ...given,
    activity: given.activity ?? (config.activity ? AUTH_PATHS.activity : undefined),
    testSignIn: given.testSignIn ?? (config.testSignIn ? AUTH_PATHS.testSignIn : undefined)
  }
  const frontDoor = config.frontDoor ?? '/'
  const sessionCookie = `${config.cookiePrefix}_session`
  const oauthCookie = `${config.cookiePrefix}_oauth`
  const oauthPath = withSlash(paths.callback.replace(/[^/]+\/?$/, ''))
  const now = () => (config.now ?? Date.now)()
  const admins = new Set(
    (config.adminIds ?? '')
      .split(',')
      .map(id => id.trim())
      .filter(Boolean)
  )
  const route = new Map<string, keyof AuthPaths>(
    // Reversed, so where two names share a path the first listed (a site's own) wins.
    (Object.entries(paths) as [keyof AuthPaths, string | undefined][])
      .flatMap(([name, path]) => (path === undefined ? [] : [[withSlash(path), name] as const]))
      .reverse()
  )

  /** The rooms' name for an account: its Discord id, or a test account's stand-in. */
  const personOf = async (a: Account): Promise<string> =>
    a.discordId ?? `${TEST_SUBJECT}${await sha256Hex(a.testEmail ?? a.accountId)}`

  const identityFor = async (a: Account): Promise<Identity> => ({
    accountId: a.accountId,
    discordId: await personOf(a),
    name: a.name,
    avatarUrl: a.avatarUrl,
    admin: a.discordId !== null && admins.has(a.discordId)
  })

  const callbackOrigin = (url: URL): string =>
    config.callbackOrigin?.replace(/\/$/, '') || url.origin

  const discordClient = (url: URL): Discord | null =>
    config.discord
      ? new Discord(
          config.discord.clientId,
          config.discord.clientSecret,
          `${callbackOrigin(url)}${paths.callback}`
        )
      : null

  const frame = (): string | null =>
    config.activity && config.discord ? activityOrigin(config.discord.clientId) : null

  /**
   * Whether a request comes from the Activity's frame: its origin, or a GET's
   * referrer (Discord's proxy passes it on; a frame's same-origin GET sends no origin).
   */
  function inActivity(request: Request): boolean {
    const origin = frame()
    if (origin === null) return false
    const sent = request.headers.get('origin')
    if (sent !== null) return sent === origin
    return (request.headers.get('referer') ?? '').startsWith(`${origin}/`)
  }

  /** A write from this site's own page, or from its Activity's frame. */
  const fromSite = (request: Request, url: URL): boolean =>
    sameOrigin(request, url) || (frame() !== null && request.headers.get('origin') === frame())

  /** The session cookie as this request's browser keeps it: partitioned in the Activity's frame. */
  const sessionSet = (request: Request, url: URL, value: string, maxAgeS: number): string =>
    inActivity(request)
      ? activityCookie(sessionCookie, value, maxAgeS)
      : setCookie(url, sessionCookie, value, maxAgeS)

  /**
   * The preview a round trip started on, when it came back here instead: the
   * callback answers it there, Discord's query unchanged. `null` for a state
   * this host keeps.
   */
  function handOn(url: URL): Response | null {
    const suffix = previewSuffix()
    if (suffix === null) return null
    const state = url.searchParams.get('state') ?? ''
    const at = state.lastIndexOf(STATE_HOST)
    if (at < 0) return null
    const host = state.slice(0, at)
    // One label, then the site's own suffix: nothing else (a `/`, `#`, `@`, a
    // look-alike domain) can point the redirect at a host the site does not serve.
    if (host === url.host || !host.endsWith(suffix)) return null
    if (!LABEL.test(host.slice(0, -suffix.length))) return null
    return redirect(`https://${host}${paths.callback}${url.search}`)
  }

  /** The site's preview suffix, when it is one handing on can trust (it starts with `-` or `.`). */
  function previewSuffix(): string | null {
    const suffix = config.previewSuffix?.toLowerCase()
    return suffix && /^[-.]/.test(suffix) ? suffix : null
  }

  function failed(url: URL, on: boolean): string[] {
    const at = config.failedMark?.indexOf('=') ?? -1
    if (!config.failedMark || at < 1 || at === config.failedMark.length - 1) return []
    const name = config.failedMark.slice(0, at)
    const value = config.failedMark.slice(at + 1)
    return [setCookie(url, name, on ? value : '', on ? FAILED_TTL_S : 0, { httpOnly: false })]
  }

  function signIn(url: URL): Response {
    const discord = discordClient(url)
    if (discord === null) return new Response('Sign-in is not configured here', { status: 503 })
    // Marked whenever the callback is elsewhere: the callback's own previewSuffix decides.
    const own = callbackOrigin(url) === url.origin
    const state = own ? generateState() : `${url.host}${STATE_HOST}${generateState()}`
    const verifier = generateCodeVerifier()
    const to = sitePath(url.searchParams.get('to'), frontDoor)
    const authorize = discord.createAuthorizationURL(state, verifier, [
      ...(config.scopes ?? ['identify', 'email'])
    ])
    return redirect(authorize.href, [
      setCookie(url, oauthCookie, base64urlJson({ state, verifier, to }), OAUTH_TTL_S, {
        path: oauthPath
      })
    ])
  }

  function readOAuth(request: Request): OAuthCookie | null {
    const raw = readCookie(request, oauthCookie)
    const value = raw ? (fromBase64urlJson(raw) as Partial<OAuthCookie> | null) : null
    return value && typeof value.state === 'string' && typeof value.verifier === 'string'
      ? { state: value.state, verifier: value.verifier, to: String(value.to ?? '') }
      : null
  }

  /**
   * The Discord user's account saved (made on its first sign-in, or taken over
   * from one made ahead where `claimWaiting` says so) and a session opened: its
   * token. The browser's earlier session, if any, ends with this one's start.
   */
  async function signInAs(
    request: Request,
    user: DiscordUser,
    keepEmail: boolean
  ): Promise<string> {
    const at = now()
    const username = config.claimWaiting ? user.username : undefined
    const known = await accountIdOf(config.sql, user.id, username)
    const save = (accountId: string) =>
      saveAccount(
        config.sql,
        {
          accountId,
          discordId: user.id,
          name: user.global_name || user.username,
          avatarUrl: discordAvatar(user),
          email: user.email || null
        },
        at,
        keepEmail
      )
    let accountId = known ?? crypto.randomUUID()
    try {
      await save(accountId)
    } catch (error) {
      // A first sign-in racing another (two tabs): the other made the account.
      const made = known === null ? await accountIdOf(config.sql, user.id) : null
      if (made === null) throw error
      accountId = made
      await save(accountId)
    }
    return openFresh(request, accountId, at)
  }

  /** A new session for the account; then the one the request's cookie named is closed. */
  async function openFresh(request: Request, accountId: string, at: number): Promise<string> {
    const token = await openSession(config.sql, accountId, at)
    const earlier = readCookie(request, sessionCookie)
    // The new session stands even if the earlier one cannot be closed now; it expires.
    if (earlier)
      await closeSession(config.sql, earlier).catch(err =>
        reportError(err, { step: 'close-earlier-session' })
      )
    return token
  }

  async function callback(request: Request, url: URL): Promise<Response> {
    const handed = handOn(url)
    if (handed !== null) return handed
    const saved = readOAuth(request)
    const clear = setCookie(url, oauthCookie, '', 0, { path: oauthPath })
    const to = sitePath(saved?.to, frontDoor)
    const code = url.searchParams.get('code')
    const discord = discordClient(url)
    // Cancelled on Discord's page, or a stale or forged round trip.
    if (!code || saved === null || saved.state !== url.searchParams.get('state') || !discord)
      return redirect(to, [clear, ...failed(url, true)])
    try {
      const tokens = await discord.validateAuthorizationCode(code, saved.verifier)
      const res = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { authorization: `Bearer ${tokens.accessToken()}` }
      })
      if (!res.ok) throw new Error(`Discord /users/@me answered ${res.status}`)
      const user = (await res.json()) as DiscordUser
      const token = await signInAs(
        request,
        user,
        !(config.scopes ?? ['identify', 'email']).includes('email')
      )
      return redirect(to, [
        clear,
        setCookie(url, sessionCookie, token, SESSION_MS / 1000),
        ...failed(url, false)
      ])
    } catch (err) {
      // Discord's refusal is named (`invalid_client` is a wrong secret), not just its stack.
      const reason =
        err instanceof OAuth2RequestError ? `: ${err.code} ${err.description ?? ''}`.trimEnd() : ''
      reportError(err, { step: 'discord-sign-in', message: `Discord sign-in failed${reason}` })
      return redirect(to, [clear, ...failed(url, true)])
    }
  }

  async function session(request: Request, url: URL): Promise<Response> {
    const raw = readCookie(request, sessionCookie)
    const signedOut = () => json(null, 401, raw ? [sessionSet(request, url, '', 0)] : [])
    if (!raw) return signedOut()
    const found = await readSession(config.sql, raw, now())
    if (found === null) return signedOut()
    const answer: SessionAnswer = {
      account: found.account.accountId,
      person: await personOf(found.account),
      name: found.account.name,
      avatarUrl: found.account.avatarUrl
    }
    return json(
      answer,
      200,
      found.renewed ? [sessionSet(request, url, raw, SESSION_MS / 1000)] : []
    )
  }

  const closed = (request: Request, url: URL): Response =>
    new Response(null, {
      status: 204,
      headers: { 'set-cookie': sessionSet(request, url, '', 0), 'cache-control': 'no-store' }
    })

  async function signOut(request: Request, url: URL): Promise<Response> {
    const raw = readCookie(request, sessionCookie)
    if (raw) await closeSession(config.sql, raw)
    return closed(request, url)
  }

  /** Everything the account holds, then its sign-in and every session, so no cookie outlives it. */
  async function deleteAccount(request: Request, url: URL): Promise<Response> {
    const raw = readCookie(request, sessionCookie)
    const found = raw ? await readSession(config.sql, raw, now()) : null
    if (found === null)
      return json(
        { errorMessage: 'Not signed in' },
        401,
        raw ? [sessionSet(request, url, '', 0)] : []
      )
    const refused = (await config.removeAccount?.(await identityFor(found.account))) ?? null
    if (refused !== null) return refused
    await forgetAccount(config.sql, found.account.accountId)
    return closed(request, url)
  }

  /** `GET activity`: the client id the Activity's SDK starts with, or 503 unset. */
  function activityClient(): Response {
    if (!config.discord) return new Response('Sign-in is not configured here', { status: 503 })
    return json({ clientId: config.discord.clientId })
  }

  /**
   * `POST activity {code}`: the code the SDK's `authorize` gave, traded with
   * Discord (an Activity's code has no redirect), the account saved and a
   * session opened in the frame's partitioned cookie. Answers Discord's access
   * token, which the SDK's `authenticate` takes. A refused code is a 401, and
   * nothing is saved.
   */
  async function activityToken(request: Request): Promise<Response> {
    if (!config.discord) return new Response('Sign-in is not configured here', { status: 503 })
    const body = (await request.json().catch(() => null)) as { code?: unknown } | null
    const code = body?.code
    if (typeof code !== 'string' || code === '') return json({ errorMessage: 'No code' }, 400)
    const refused = (): Response => json({ errorMessage: 'Discord refused the sign-in' }, 401)
    const { clientId, clientSecret } = config.discord
    let accessToken: string
    let user: DiscordUser
    try {
      const traded = await fetch('https://discord.com/api/oauth2/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'authorization_code',
          code
        })
      })
      if (!traded.ok) throw new Error(`Discord refused the Activity's code: ${traded.status}`)
      const given = ((await traded.json()) as { access_token?: unknown }).access_token
      if (typeof given !== 'string' || given === '')
        throw new Error('Discord gave the Activity no access token')
      accessToken = given
      const res = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { authorization: `Bearer ${accessToken}` }
      })
      if (!res.ok) throw new Error(`Discord /users/@me answered ${res.status}`)
      user = (await res.json()) as DiscordUser
    } catch (err) {
      reportError(err, { step: 'activity-sign-in' })
      return refused()
    }
    let token: string
    try {
      // The Activity asks `identify` only: a saved email stays.
      token = await signInAs(request, user, true)
    } catch (err) {
      reportError(err, { step: 'activity-sign-in', message: 'Activity sign-in could not be saved' })
      return json({ errorMessage: 'Sign-in failed' }, 500)
    }
    return json({ accessToken }, 200, [activityCookie(sessionCookie, token, SESSION_MS / 1000)])
  }

  /**
   * The test seam: `signUp` makes the account (and refuses one that exists, so
   * a run never inherits another's data); `signIn` returns to one with the same
   * password.
   */
  async function testSignIn(request: Request, url: URL): Promise<Response> {
    const body = (await request.json().catch(() => null)) as {
      email?: unknown
      password?: unknown
      flow?: unknown
    } | null
    const { email, password, flow } = body ?? {}
    if (typeof email !== 'string' || typeof password !== 'string' || email === '')
      return new Response('email and password', { status: 400 })
    const secret = await passwordHash(password, email)
    const existing = await testSecret(config.sql, email)
    const matches = typeof existing === 'string' && sameText(existing, secret)
    if (flow === 'signIn' ? !matches : existing !== undefined)
      return new Response(flow === 'signIn' ? 'Invalid credentials' : 'Account exists', {
        status: flow === 'signIn' ? 401 : 409
      })
    const at = now()
    const accountId = (await testAccountIdOf(config.sql, email)) ?? crypto.randomUUID()
    try {
      await saveTestAccount(config.sql, { accountId, email, secret }, at)
    } catch (error) {
      // Two sign-ups for one email at once: the other made it.
      const made =
        flow !== 'signIn' &&
        (await testSecret(config.sql, email).catch(() => undefined)) !== undefined
      if (made) return new Response('Account exists', { status: 409 })
      throw error
    }
    const token = await openFresh(request, accountId, at)
    return new Response(null, {
      status: 204,
      headers: { 'set-cookie': sessionSet(request, url, token, SESSION_MS / 1000) }
    })
  }

  return {
    async handle(request) {
      const url = new URL(request.url)
      const get = request.method === 'GET'
      const post = request.method === 'POST'
      // HEAD and OPTIONS stay the site's to answer.
      const passed = request.method === 'HEAD' || request.method === 'OPTIONS'
      const postOnly = (allow = 'POST'): Response =>
        new Response('Method Not Allowed', { status: 405, headers: { allow } })
      const guarded = (run: () => Promise<Response>): Promise<Response> =>
        fromSite(request, url) ? run() : Promise.resolve(new Response('Forbidden', { status: 403 }))
      switch (route.get(withSlash(url.pathname))) {
        case 'signIn':
          return get ? signIn(url) : null
        case 'callback':
          return get ? callback(request, url) : null
        case 'session':
          return get ? session(request, url) : null
        case 'signOut':
          return post ? guarded(() => signOut(request, url)) : postOnly()
        case 'deleteAccount':
          return post ? guarded(() => deleteAccount(request, url)) : postOnly()
        case 'activity':
          if (!config.activity) return null
          if (get) return activityClient()
          if (passed) return null
          return post ? guarded(() => activityToken(request)) : postOnly('GET, POST')
        case 'testSignIn':
          if (!config.testSignIn || passed) return null
          return post ? guarded(() => testSignIn(request, url)) : postOnly()
        default:
          return null
      }
    },
    async identityOf(request) {
      const raw = readCookie(request, sessionCookie)
      if (!raw) return null
      // Never renews: only the session route sets the cookie again.
      const found = await readSession(config.sql, raw, now(), false)
      return found === null ? null : await identityFor(found.account)
    }
  }
}
