/**
 * The tables sign-in keeps, as SQL a site copies into its own migrations (or
 * runs with `wrangler d1 execute`). Each statement is `if not exists`, so it
 * is safe on a database that already has them, as both sites' do.
 */
export const SIGN_IN_SQL = `-- Accounts and sessions, as @srdtown/worker's sign-in keeps them.
--
-- An account's id is made on its first sign-in and found again by its
-- discord_id. name and avatar_url are Discord's, refreshed by every sign-in.
create table if not exists accounts (
  account_id text primary key,
  discord_id text unique,
  name text,
  avatar_url text,
  email text,
  created_at integer not null,
  updated_at integer not null
);

-- A session is a random token in an HttpOnly cookie; this keeps only its
-- SHA-256, so a read of the database signs nobody in.
create table if not exists sessions (
  id text primary key,
  account_id text not null references accounts(account_id) on delete cascade,
  expires_at integer not null
);
create index if not exists sessions_by_account on sessions(account_id);
`

/**
 * The test seam's columns (`AuthConfig.testSignIn`), added to `SIGN_IN_SQL`'s
 * accounts: a test account signs in by email and password, with no Discord id.
 * Not `if not exists` (SQLite has none for a column): run it once, in its own
 * migration, on a site that turns the seam on.
 */
export const TEST_SIGN_IN_SQL = `-- A test account (no Discord): its email and its password's PBKDF2 hash.
alter table accounts add column test_email text;
alter table accounts add column secret text;
create unique index if not exists accounts_by_test_email on accounts(test_email);
`
