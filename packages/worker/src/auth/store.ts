/** Accounts and sessions, in a site's D1 database (`SIGN_IN_SQL` from `@srdtown/worker/d1`). */

import type { Sql } from '../d1/sql'
import { randomToken, sha256Hex } from './crypto'

/** How an account signs in, and the profile that sign-in brings. */
export interface SignIn {
  /** `null` only for a test account (`TEST_SIGN_IN_SQL`), which signs in by email. */
  discordId: string | null
  /** A test account's email; absent or `null` for a Discord one. */
  testEmail?: string | null | undefined
  name: string | null
  avatarUrl: string | null
  email: string | null
}

export interface Account extends SignIn {
  accountId: string
}

interface AccountRow {
  account_id: string
  discord_id: string | null
  /** Only where the site added the test seam's columns (`TEST_SIGN_IN_SQL`). */
  test_email?: string | null
  name: string | null
  avatar_url: string | null
  email: string | null
}

function accountOf(row: AccountRow): Account {
  return {
    accountId: row.account_id,
    discordId: row.discord_id,
    ...(row.test_email ? { testEmail: row.test_email } : {}),
    name: row.name,
    avatarUrl: row.avatar_url,
    email: row.email
  }
}

/** How long a session lasts; one used in its second half is renewed for as long again. */
export const SESSION_MS: number = 30 * 24 * 60 * 60 * 1000

/**
 * The `discord_id` of an account made ahead for someone who has not signed in
 * yet, under their Discord username, so what is saved for them waits until
 * their first sign-in takes it over.
 */
export const waitingFor = (username: string): string => `pending:${username.trim().toLowerCase()}`

/**
 * The id of the account this Discord id signs in to, or `null` for its first.
 * Given `username`, a first sign-in takes over the account made ahead under
 * it ({@link waitingFor}). Discord usernames are unique but can change hands,
 * so a site turns this on only where that risk is accepted (`claimWaiting`).
 */
export async function accountIdOf(
  sql: Sql,
  discordId: string,
  username?: string
): Promise<string | null> {
  const row = await sql.first<{ account_id: string }>(
    'select account_id from accounts where discord_id = ?',
    discordId
  )
  if (row || !username) return row?.account_id ?? null
  const ahead = await sql.first<{ account_id: string }>(
    'select account_id from accounts where discord_id = ?',
    waitingFor(username)
  )
  return ahead?.account_id ?? null
}

/**
 * Saves the account under its id, its profile refreshed from the sign-in.
 * `keepEmail`: this sign-in never asked for the email, so a saved one stays.
 */
export async function saveAccount(
  sql: Sql,
  account: Account,
  now: number,
  keepEmail = false
): Promise<void> {
  const email = keepEmail ? 'coalesce(excluded.email, accounts.email)' : 'excluded.email'
  await sql.run(
    `insert into accounts (account_id, discord_id, name, avatar_url, email, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?)
     on conflict (account_id) do update set
       discord_id = excluded.discord_id, name = excluded.name,
       avatar_url = excluded.avatar_url, email = ${email},
       updated_at = excluded.updated_at`,
    account.accountId,
    account.discordId,
    account.name,
    account.avatarUrl,
    account.email,
    now,
    now
  )
}

/** A test account's stored password hash, or `undefined` when there is no such account. */
export async function testSecret(sql: Sql, email: string): Promise<string | null | undefined> {
  const row = await sql.first<{ secret: string | null }>(
    'select secret from accounts where test_email = ?',
    email
  )
  return row === null ? undefined : row.secret
}

/** The id of the test account `email` signs in to, or `null` for its first. */
export async function testAccountIdOf(sql: Sql, email: string): Promise<string | null> {
  const row = await sql.first<{ account_id: string }>(
    'select account_id from accounts where test_email = ?',
    email
  )
  return row?.account_id ?? null
}

/** Saves a test account: no Discord id, its email and the password's hash (kept once set). */
export async function saveTestAccount(
  sql: Sql,
  account: { accountId: string; email: string; secret: string },
  now: number
): Promise<void> {
  await sql.run(
    `insert into accounts
       (account_id, discord_id, test_email, name, avatar_url, email, secret, created_at, updated_at)
     values (?, null, ?, null, null, ?, ?, ?, ?)
     on conflict (account_id) do update set
       secret = coalesce(accounts.secret, excluded.secret), updated_at = excluded.updated_at`,
    account.accountId,
    account.email,
    account.email,
    account.secret,
    now,
    now
  )
}

/** A new session for the account: the cookie's token. Its expired sessions go. */
export async function openSession(sql: Sql, accountId: string, now: number): Promise<string> {
  const token = randomToken()
  await sql.run('delete from sessions where account_id = ? and expires_at <= ?', accountId, now)
  await sql.run(
    'insert into sessions (id, account_id, expires_at) values (?, ?, ?)',
    await sha256Hex(token),
    accountId,
    now + SESSION_MS
  )
  return token
}

export interface Session {
  account: Account
  /** Whether this read renewed it, so the cookie is set again. */
  renewed: boolean
}

/**
 * The live session the token names, `null` if none. With `renew`, one in its
 * second half is renewed: only a caller that sets the cookie again may renew,
 * or the database outlives the cookie.
 */
export async function readSession(
  sql: Sql,
  token: string,
  now: number,
  renew = true
): Promise<Session | null> {
  const id = await sha256Hex(token)
  const row = await sql.first<AccountRow & { expires_at: number }>(
    `select accounts.*, sessions.expires_at from sessions
     join accounts on accounts.account_id = sessions.account_id
     where sessions.id = ? and sessions.expires_at > ?`,
    id,
    now
  )
  if (row === null) return null
  const renewed = renew && row.expires_at - now < SESSION_MS / 2
  if (renewed)
    await sql.run('update sessions set expires_at = ? where id = ?', now + SESSION_MS, id)
  return { account: accountOf(row), renewed }
}

export async function closeSession(sql: Sql, token: string): Promise<void> {
  await sql.run('delete from sessions where id = ?', await sha256Hex(token))
}

/**
 * The account's sign-in and every session it has, gone. What the site saved
 * for the account is the site's to delete first (`AuthConfig.removeAccount`).
 */
export async function forgetAccount(sql: Sql, accountId: string): Promise<void> {
  // Sessions first, so a `sessions` table declared without `on delete cascade` never blocks it.
  await sql.run('delete from sessions where account_id = ?', accountId)
  await sql.run('delete from accounts where account_id = ?', accountId)
}
