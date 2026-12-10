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
 * Every other route asks `identityOf` who is calling.
 */

import { Discord, generateCodeVerifier, generateState, OAuth2RequestError } from 'arctic'
import { json, readCookie, redirect, sameOrigin, setCookie, sitePath } from '../http'
import type { Sql } from '../d1/sql'
import { reportError } from '../errors/server'
import { base64urlJson, fromBase64urlJson } from './crypto'
import type { Account } from './store'
import {
  accountIdOf,
  closeSession,
  forgetAccount,
  openSession,
  readSession,
  SESSION_MS,
  saveAccount
} from './store'

/** The sign-in's addresses. Matched with or without a closing slash. */
export interface AuthPaths {
  signIn: string
  callback: string
  session: string
  signOut: string
  deleteAccount: string
}

/** Where the sign-in lives unless a site says otherwise: under `/auth/`, each ending in a slash. */
export const AUTH_PATHS: AuthPaths = {
  signIn: '/auth/sign-in/',
  callback: '/auth/callback/',
  session: '/auth/session/',
  signOut: '/auth/sign-out/',
  deleteAccount: '/auth/delete-account/'
}

/** Who a Worker route's caller is. The family's Identity contract. */
export interface Identity {
  accountId: string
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
  const paths = config.paths ?? AUTH_PATHS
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
    (Object.entries(paths) as [keyof AuthPaths, string][]).map(([name, path]) => [
      withSlash(path),
      name
    ])
  )

  const identityFor = (a: Account): Identity => ({
    accountId: a.accountId,
    discordId: a.discordId,
    name: a.name,
    avatarUrl: a.avatarUrl,
    admin: admins.has(a.discordId)
  })

  const discordClient = (url: URL): Discord | null =>
    config.discord
      ? new Discord(
          config.discord.clientId,
          config.discord.clientSecret,
          `${url.origin}${paths.callback}`
        )
      : null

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
    const state = generateState()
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

  async function callback(request: Request, url: URL): Promise<Response> {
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
      const at = now()
      const username = config.claimWaiting ? user.username : undefined
      const known = await accountIdOf(config.sql, user.id, username)
      const asked = config.scopes ?? ['identify', 'email']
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
          !asked.includes('email')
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
      // The browser's earlier session, if any, ends with this one's start.
      const earlier = readCookie(request, sessionCookie)
      if (earlier) await closeSession(config.sql, earlier)
      const token = await openSession(config.sql, accountId, at)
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
    const signedOut = () => json(null, 401, raw ? [setCookie(url, sessionCookie, '', 0)] : [])
    if (!raw) return signedOut()
    const found = await readSession(config.sql, raw, now())
    if (found === null) return signedOut()
    const answer: SessionAnswer = {
      account: found.account.accountId,
      name: found.account.name,
      avatarUrl: found.account.avatarUrl
    }
    return json(
      answer,
      200,
      found.renewed ? [setCookie(url, sessionCookie, raw, SESSION_MS / 1000)] : []
    )
  }

  const closed = (url: URL): Response =>
    new Response(null, {
      status: 204,
      headers: { 'set-cookie': setCookie(url, sessionCookie, '', 0), 'cache-control': 'no-store' }
    })

  async function signOut(request: Request, url: URL): Promise<Response> {
    const raw = readCookie(request, sessionCookie)
    if (raw) await closeSession(config.sql, raw)
    return closed(url)
  }

  /** Everything the account holds, then its sign-in and every session, so no cookie outlives it. */
  async function deleteAccount(request: Request, url: URL): Promise<Response> {
    const raw = readCookie(request, sessionCookie)
    const found = raw ? await readSession(config.sql, raw, now()) : null
    if (found === null)
      return json(
        { errorMessage: 'Not signed in' },
        401,
        raw ? [setCookie(url, sessionCookie, '', 0)] : []
      )
    const refused = (await config.removeAccount?.(identityFor(found.account))) ?? null
    if (refused !== null) return refused
    await forgetAccount(config.sql, found.account.accountId)
    return closed(url)
  }

  return {
    async handle(request) {
      const url = new URL(request.url)
      const get = request.method === 'GET'
      const post = request.method === 'POST'
      const postOnly = (): Response =>
        new Response('Method Not Allowed', { status: 405, headers: { allow: 'POST' } })
      const guarded = (run: () => Promise<Response>): Promise<Response> =>
        sameOrigin(request, url)
          ? run()
          : Promise.resolve(new Response('Forbidden', { status: 403 }))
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
        default:
          return null
      }
    },
    async identityOf(request) {
      const raw = readCookie(request, sessionCookie)
      if (!raw) return null
      // Never renews: only the session route sets the cookie again.
      const found = await readSession(config.sql, raw, now(), false)
      return found === null ? null : identityFor(found.account)
    }
  }
}
