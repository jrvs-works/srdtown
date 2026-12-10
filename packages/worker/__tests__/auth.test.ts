import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import type { AuthConfig, Identity, SessionAnswer } from '../src/auth'
import {
  AUTH_PATHS,
  activityOrigin,
  createAuth,
  discordAvatar,
  SESSION_MS,
  waitingFor
} from '../src/auth'
import { SIGN_IN_SQL, TEST_SIGN_IN_SQL } from '../src/d1'
import { seedAccounts, testDatabase } from '../src/d1/testing'

const ORIGIN = 'https://site.example'
let discordUser: Record<string, unknown>
let calls: string[]

beforeEach(() => {
  calls = []
  discordUser = { id: '80351110224678912', username: 'wren', global_name: 'Wren', avatar: null }
  spyOn(globalThis, 'fetch').mockImplementation((async (
    input: string | URL | Request,
    init?: RequestInit
  ) => {
    const request = new Request(input instanceof Request ? input.url : String(input), init)
    calls.push(request.url)
    if (request.url === 'https://discord.com/api/oauth2/token')
      return Response.json({ access_token: 'discord-token', token_type: 'Bearer' })
    if (request.url === 'https://discord.com/api/v10/users/@me') return Response.json(discordUser)
    return new Response('unexpected', { status: 500 })
  }) as unknown as typeof fetch)
  spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  ;(globalThis.fetch as unknown as { mockRestore(): void }).mockRestore()
  ;(console.error as unknown as { mockRestore(): void }).mockRestore()
})

function config(overrides: Partial<AuthConfig> = {}): AuthConfig {
  return {
    sql: testDatabase(),
    discord: { clientId: 'client', clientSecret: 'secret' },
    cookiePrefix: 'tt',
    frontDoor: '/app/',
    ...overrides
  }
}

const get = (path: string, cookie = '') => new Request(`${ORIGIN}${path}`, { headers: { cookie } })
const post = (path: string, cookie = '', origin = ORIGIN) =>
  new Request(`${ORIGIN}${path}`, { method: 'POST', headers: { cookie, origin } })
const cookies = (res: Response) => res.headers.getSetCookie().map(c => c.split(';')[0] ?? '')

async function answer(request: Request, c: AuthConfig): Promise<Response> {
  const res = await createAuth(c).handle(request)
  if (res === null) throw new Error(`no answer for ${request.url}`)
  return res
}

/** The whole round trip: the session cookie it ends with. */
async function signedIn(c: AuthConfig, to = '/app/#/sheet/abc'): Promise<string> {
  const start = await answer(get(`${AUTH_PATHS.signIn}?to=${encodeURIComponent(to)}`), c)
  const oauth = cookies(start).find(x => x.startsWith('tt_oauth=')) ?? ''
  const state = new URL(start.headers.get('location') ?? '').searchParams.get('state')
  const back = await answer(get(`${AUTH_PATHS.callback}?code=abc&state=${state}`, oauth), c)
  expect(back.headers.get('location')).toBe(to)
  return cookies(back).find(x => x.startsWith('tt_session=')) ?? ''
}

describe('signing in with Discord', () => {
  test('answers 503 where Discord is not configured', async () => {
    const res = await answer(get(AUTH_PATHS.signIn), config({ discord: undefined }))
    expect(res.status).toBe(503)
  })

  test('sends the player to Discord with PKCE and this origin’s callback', async () => {
    const res = await answer(get(AUTH_PATHS.signIn), config())
    const to = new URL(res.headers.get('location') ?? '')
    expect(to.origin + to.pathname).toBe('https://discord.com/oauth2/authorize')
    expect(to.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/callback/`)
    expect(to.searchParams.get('code_challenge_method')).toBe('S256')
    expect(to.searchParams.get('scope')).toBe('identify email')
    expect(res.headers.get('set-cookie')).toContain(
      'Path=/auth/; Max-Age=600; HttpOnly; SameSite=Lax; Secure'
    )
  })

  test('asks only the scopes a site names', async () => {
    const res = await answer(get(AUTH_PATHS.signIn), config({ scopes: ['identify'] }))
    expect(new URL(res.headers.get('location') ?? '').searchParams.get('scope')).toBe('identify')
  })

  test('opens a session, back on the page the player left, and says who it is', async () => {
    const c = config()
    const session = await signedIn(c)
    expect(session).toMatch(/^tt_session=[0-9a-f]{64}$/)
    const res = await answer(get(AUTH_PATHS.session, session), c)
    const body = (await res.json()) as SessionAnswer
    expect(body.name).toBe('Wren')
    expect(body.person).toBe('80351110224678912')
    expect(body.avatarUrl).toStartWith('https://cdn.discordapp.com/embed/avatars/')
  })

  test('the same Discord id signs in to the same account', async () => {
    const c = config()
    const read = async (s: string) =>
      ((await (await answer(get(AUTH_PATHS.session, s), c)).json()) as SessionAnswer).account
    expect(await read(await signedIn(c))).toBe(await read(await signedIn(c)))
  })

  test('a first sign-in takes over the account made ahead under its username', async () => {
    const db = testDatabase()
    seedAccounts(db, { accountId: 'ahead', discordId: waitingFor('Wren ') })
    const c = config({ sql: db, claimWaiting: true })
    const res = await answer(get(AUTH_PATHS.session, await signedIn(c)), c)
    expect(((await res.json()) as SessionAnswer).account).toBe('ahead')
  })

  test('without claimWaiting, an account made ahead is left alone', async () => {
    const db = testDatabase()
    seedAccounts(db, { accountId: 'ahead', discordId: waitingFor('wren') })
    const c = config({ sql: db })
    const res = await answer(get(AUTH_PATHS.session, await signedIn(c)), c)
    expect(((await res.json()) as SessionAnswer).account).not.toBe('ahead')
  })

  test('a first sign-in that loses a race to another lands on the account it made', async () => {
    const db = testDatabase()
    const c = config({ sql: db })
    const start = await answer(get(AUTH_PATHS.signIn), c)
    const oauth = cookies(start).find(x => x.startsWith('tt_oauth=')) ?? ''
    const state = new URL(start.headers.get('location') ?? '').searchParams.get('state')
    // The other tab finishes first, between this one's look-up and its save.
    const first = db.first.bind(db)
    let looked = false
    db.first = async <Row>(query: string, ...bindings: (string | number | null)[]) => {
      const row = await first<Row>(query, ...bindings)
      if (!looked && query.includes('from accounts where discord_id')) {
        looked = true
        seedAccounts(db, { accountId: 'other-tab', discordId: '80351110224678912' })
      }
      return row
    }
    const back = await answer(get(`${AUTH_PATHS.callback}?code=abc&state=${state}`, oauth), c)
    const session = cookies(back).find(x => x.startsWith('tt_session=')) ?? ''
    const res = await answer(get(AUTH_PATHS.session, session), c)
    expect(((await res.json()) as SessionAnswer).account).toBe('other-tab')
  })

  test('a `to` naming another host lands on the front door', async () => {
    const c = config()
    for (const to of ['//evil.test/x', '/\\evil.test', 'https://evil.test/']) {
      const start = await answer(get(`${AUTH_PATHS.signIn}?to=${encodeURIComponent(to)}`), c)
      const oauth = cookies(start).find(x => x.startsWith('tt_oauth=')) ?? ''
      const state = new URL(start.headers.get('location') ?? '').searchParams.get('state')
      const back = await answer(get(`${AUTH_PATHS.callback}?code=abc&state=${state}`, oauth), c)
      expect(back.headers.get('location')).toBe('/app/')
    }
  })

  test('a forged state goes back signed out, marked when the site asks', async () => {
    const c = config({ failedMark: 'signin=failed' })
    const start = await answer(get(`${AUTH_PATHS.signIn}?to=/x/`), c)
    const oauth = cookies(start).find(x => x.startsWith('tt_oauth=')) ?? ''
    const back = await answer(get(`${AUTH_PATHS.callback}?code=abc&state=wrong`, oauth), c)
    expect(back.headers.get('location')).toBe('/x/')
    expect(cookies(back)).toContain('signin=failed')
    expect(back.headers.getSetCookie().join('\n')).not.toContain('tt_session=')
  })

  test('Discord refusing the code is reported, and the player lands signed out', async () => {
    discordUser = {}
    ;(globalThis.fetch as unknown as { mockImplementation(f: unknown): void }).mockImplementation(
      async () => new Response('{"error":"invalid_client"}', { status: 401 })
    )
    const c = config()
    const start = await answer(get(AUTH_PATHS.signIn), c)
    const oauth = cookies(start).find(x => x.startsWith('tt_oauth=')) ?? ''
    const state = new URL(start.headers.get('location') ?? '').searchParams.get('state')
    const back = await answer(get(`${AUTH_PATHS.callback}?code=abc&state=${state}`, oauth), c)
    expect(back.headers.get('location')).toBe('/app/')
    expect(console.error).toHaveBeenCalled()
  })
})

describe('sessions', () => {
  test('no cookie, or a stale one, is a 401 that clears it', async () => {
    const c = config()
    expect((await answer(get(AUTH_PATHS.session), c)).status).toBe(401)
    const stale = await answer(get(AUTH_PATHS.session, 'tt_session=nope'), c)
    expect(stale.status).toBe(401)
    expect(cookies(stale)).toContain('tt_session=')
  })

  test('a session in its second half is renewed', async () => {
    let clock = 1_000_000
    const c = config({ now: () => clock })
    const session = await signedIn(c)
    clock += SESSION_MS * 0.75
    const res = await answer(get(AUTH_PATHS.session, session), c)
    expect(res.status).toBe(200)
    expect(cookies(res)).toContain(session)
    clock += SESSION_MS * 0.75
    expect((await answer(get(AUTH_PATHS.session, session), c)).status).toBe(200)
  })

  test('an expired session signs nobody in', async () => {
    let clock = 0
    const c = config({ now: () => clock })
    const session = await signedIn(c)
    clock += SESSION_MS + 1
    expect((await answer(get(AUTH_PATHS.session, session), c)).status).toBe(401)
  })

  test('signing out closes it; another origin may not', async () => {
    const c = config()
    const session = await signedIn(c)
    expect((await answer(post(AUTH_PATHS.signOut, session, 'https://evil.test'), c)).status).toBe(
      403
    )
    expect((await answer(post(AUTH_PATHS.signOut, session), c)).status).toBe(204)
    expect((await answer(get(AUTH_PATHS.session, session), c)).status).toBe(401)
  })

  test('identityOf names the caller, and admins by Discord id', async () => {
    const c = config({ adminIds: ' 1, 80351110224678912 ' })
    const auth = createAuth(c)
    const session = await signedIn(c)
    const who = await auth.identityOf(get('/anything', session))
    expect(who).toMatchObject({ discordId: '80351110224678912', name: 'Wren', admin: true })
    expect(await auth.identityOf(get('/anything'))).toBeNull()
  })

  test('identityOf never renews, so the cookie and the database end together', async () => {
    let clock = 0
    const db = testDatabase()
    const c = config({ sql: db, now: () => clock })
    const session = await signedIn(c)
    clock += SESSION_MS * 0.75
    await createAuth(c).identityOf(get('/anything', session))
    const row = await db.first<{ expires_at: number }>('select expires_at from sessions')
    expect(row?.expires_at).toBe(SESSION_MS)
  })

  test('a failed mark without a value marks nothing', async () => {
    const c = config({ failedMark: 'signin' })
    const back = await answer(get(`${AUTH_PATHS.callback}?code=abc&state=x`), c)
    expect(cookies(back).some(x => x.startsWith('signin'))).toBe(false)
  })

  test('paths match with or without the closing slash, and others are not answered', async () => {
    const c = config()
    expect((await answer(get('/auth/session'), c)).status).toBe(401)
    expect(await createAuth(c).handle(get('/auth/elsewhere/'))).toBeNull()
    expect(await createAuth(c).handle(post(AUTH_PATHS.session))).toBeNull()
    expect((await answer(get(AUTH_PATHS.signOut), c)).status).toBe(405)
  })

  test('signing in again closes the session the browser had', async () => {
    const c = config()
    const first = await signedIn(c)
    const start = await answer(get(AUTH_PATHS.signIn), c)
    const oauth = cookies(start).find(x => x.startsWith('tt_oauth=')) ?? ''
    const state = new URL(start.headers.get('location') ?? '').searchParams.get('state')
    await answer(get(`${AUTH_PATHS.callback}?code=abc&state=${state}`, `${oauth}; ${first}`), c)
    expect((await answer(get(AUTH_PATHS.session, first), c)).status).toBe(401)
  })

  test('a sign-in stands when the earlier session cannot be closed, which is reported', async () => {
    const c = config()
    const first = await signedIn(c)
    const start = await answer(get(AUTH_PATHS.signIn), c)
    const oauth = cookies(start).find(x => x.startsWith('tt_oauth=')) ?? ''
    const state = new URL(start.headers.get('location') ?? '').searchParams.get('state')
    const failing = {
      ...c,
      sql: {
        first: c.sql.first.bind(c.sql),
        all: c.sql.all.bind(c.sql),
        run: (query: string, ...bindings: (string | number | null)[]): Promise<void> =>
          query.startsWith('delete from sessions where id')
            ? Promise.reject(new Error('D1 is down'))
            : c.sql.run(query, ...bindings)
      }
    }
    const back = await answer(
      get(`${AUTH_PATHS.callback}?code=abc&state=${state}`, `${oauth}; ${first}`),
      failing
    )
    const session = cookies(back).find(x => x.startsWith('tt_session=')) ?? ''
    expect((await answer(get(AUTH_PATHS.session, session), c)).status).toBe(200)
    expect(console.error).toHaveBeenCalled()
  })
})

describe('deleting an account', () => {
  test('removes what the site holds first, then the sign-in and every session', async () => {
    const db = testDatabase()
    const removed: Identity[] = []
    const c = config({
      sql: db,
      removeAccount: async who => {
        removed.push(who)
        return null
      }
    })
    const one = await signedIn(c)
    const two = await signedIn(c)
    expect((await answer(post(AUTH_PATHS.deleteAccount, one), c)).status).toBe(204)
    expect(removed.map(w => w.discordId)).toEqual(['80351110224678912'])
    expect((await answer(get(AUTH_PATHS.session, two), c)).status).toBe(401)
    expect(await db.all('select * from accounts')).toEqual([])
  })

  test('a refusal stands, and nothing is forgotten', async () => {
    const c = config({
      removeAccount: async () => new Response('Leave your tables first', { status: 409 })
    })
    const session = await signedIn(c)
    expect((await answer(post(AUTH_PATHS.deleteAccount, session), c)).status).toBe(409)
    expect((await answer(get(AUTH_PATHS.session, session), c)).status).toBe(200)
  })

  test('signed out is a 401', async () => {
    expect((await answer(post(AUTH_PATHS.deleteAccount), config())).status).toBe(401)
  })
})

describe('the Discord Activity (activity)', () => {
  const FRAME = activityOrigin('client')
  const fromFrame = (path: string, body: unknown, cookie = '') =>
    new Request(`${ORIGIN}${path}`, {
      method: 'POST',
      headers: { cookie, origin: FRAME, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })

  test('is not answered unless the site turns it on', async () => {
    expect(await createAuth(config()).handle(get(AUTH_PATHS.activity ?? ''))).toBeNull()
  })

  test('gives the SDK its client id, or 503 without Discord', async () => {
    const res = await answer(get(AUTH_PATHS.activity ?? ''), config({ activity: true }))
    expect(await res.json()).toEqual({ clientId: 'client' })
    const none = config({ activity: true, discord: undefined })
    expect((await answer(get(AUTH_PATHS.activity ?? ''), none)).status).toBe(503)
  })

  test('trades the code for a session in a partitioned cookie, and answers the token', async () => {
    const c = config({ activity: true })
    const res = await answer(fromFrame(AUTH_PATHS.activity ?? '', { code: 'abc' }), c)
    expect(await res.json()).toEqual({ accessToken: 'discord-token' })
    const set = res.headers.get('set-cookie') ?? ''
    expect(set).toContain('SameSite=None; Secure; Partitioned')
    const session = set.split(';')[0] ?? ''
    const who = await answer(
      new Request(`${ORIGIN}${AUTH_PATHS.session}`, {
        headers: { cookie: session, referer: `${FRAME}/` }
      }),
      c
    )
    expect(((await who.json()) as SessionAnswer).name).toBe('Wren')
  })

  test('a refused code is a 401 and saves nothing; no code is a 400', async () => {
    const c = config({ activity: true })
    expect((await answer(fromFrame(AUTH_PATHS.activity ?? '', {}), c)).status).toBe(400)
    ;(globalThis.fetch as unknown as { mockImplementation(f: unknown): void }).mockImplementation(
      async () => new Response('no', { status: 400 })
    )
    expect((await answer(fromFrame(AUTH_PATHS.activity ?? '', { code: 'x' }), c)).status).toBe(401)
  })

  test('a first Activity sign-in takes over the account made ahead, where the site says so', async () => {
    const db = testDatabase()
    seedAccounts(db, { accountId: 'ahead', discordId: waitingFor('wren') })
    const c = config({ activity: true, claimWaiting: true, sql: db })
    const res = await answer(fromFrame(AUTH_PATHS.activity ?? '', { code: 'abc' }), c)
    const session = res.headers.get('set-cookie')?.split(';')[0] ?? ''
    expect((await createAuth(c).identityOf(get('/', session)))?.accountId).toBe('ahead')
  })

  test('Discord failing mid-trade is reported and answers 401, never 5xx', async () => {
    ;(globalThis.fetch as unknown as { mockImplementation(f: unknown): void }).mockImplementation(
      async () => new Response('<html>', { status: 200 })
    )
    const res = await answer(
      fromFrame(AUTH_PATHS.activity ?? '', { code: 'x' }),
      config({ activity: true })
    )
    expect(res.status).toBe(401)
    expect(console.error).toHaveBeenCalled()
  })

  test('a sign-in the database cannot save is reported and answers 500 in JSON', async () => {
    const c = config({ activity: true, sql: testDatabase({ sql: [] }) })
    const res = await answer(fromFrame(AUTH_PATHS.activity ?? '', { code: 'abc' }), c)
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ errorMessage: 'Sign-in failed' })
    expect(console.error).toHaveBeenCalled()
  })

  test('other methods are a 405 naming GET and POST', async () => {
    const res = await answer(
      new Request(`${ORIGIN}${AUTH_PATHS.activity}`, { method: 'PUT' }),
      config({ activity: true })
    )
    expect(res.status).toBe(405)
    expect(res.headers.get('allow')).toBe('GET, POST')
    const preflight = new Request(`${ORIGIN}${AUTH_PATHS.activity}`, { method: 'OPTIONS' })
    expect(await createAuth(config({ activity: true })).handle(preflight)).toBeNull()
  })

  test('a site with its own paths is still answered at the default activity path', async () => {
    const { activity: _a, testSignIn: _t, ...own } = AUTH_PATHS
    const c = config({ activity: true, paths: own })
    expect((await answer(get('/auth/activity/'), c)).status).toBe(200)
  })

  test('the frame may sign out, its cookie cleared partitioned; another origin may not', async () => {
    const c = config({ activity: true })
    const out = await answer(fromFrame(AUTH_PATHS.signOut, null), c)
    expect(out.status).toBe(204)
    expect(out.headers.get('set-cookie')).toContain('Partitioned')
    const other = await answer(post(AUTH_PATHS.activity ?? '', '', 'https://evil.example'), c)
    expect(other.status).toBe(403)
  })
})

describe('preview builds (callbackOrigin, previewSuffix)', () => {
  const PREVIEW = 'abc123-site.workers.dev'
  const previews = { callbackOrigin: ORIGIN, previewSuffix: '-site.workers.dev' }

  test('a preview sends Discord to the listed callback, naming itself in the state', async () => {
    const res = await createAuth(config(previews)).handle(
      new Request(`https://${PREVIEW}${AUTH_PATHS.signIn}`)
    )
    const to = new URL(res?.headers.get('location') ?? '')
    expect(to.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/callback/`)
    expect(to.searchParams.get('state')).toStartWith(`${PREVIEW}~`)
  })

  test('the listed callback hands the round trip on to the preview, query unchanged', async () => {
    const query = `?code=abc&state=${PREVIEW}~xyz`
    const res = await answer(get(`${AUTH_PATHS.callback}${query}`), config(previews))
    expect(res.headers.get('location')).toBe(`https://${PREVIEW}/auth/callback/${query}`)
  })

  test('a host the site does not list is never handed a code', async () => {
    const query = '?code=abc&state=evil.example~xyz'
    const res = await answer(get(`${AUTH_PATHS.callback}${query}`), config(previews))
    expect(res.headers.get('location')).toBe('/app/')
  })

  test.each([
    'evil.example%23x-site.workers.dev',
    'x.attacker-site.workers.dev',
    'evil.example',
    '-site.workers.dev'
  ])('never hands a round trip on to %s', async host => {
    const res = await answer(
      get(`${AUTH_PATHS.callback}?code=abc&state=${host}~xyz`),
      config(previews)
    )
    expect(res.headers.get('location')).toBe('/app/')
  })

  test('the state is marked wherever the callback is elsewhere: its own suffix decides', async () => {
    const res = await createAuth(config({ callbackOrigin: ORIGIN })).handle(
      new Request(`https://${PREVIEW}${AUTH_PATHS.signIn}`)
    )
    expect(new URL(res?.headers.get('location') ?? '').searchParams.get('state')).toStartWith(
      `${PREVIEW}~`
    )
  })

  test('without callbackOrigin, the state is plain and nothing is handed on', async () => {
    const res = await answer(get(AUTH_PATHS.signIn), config())
    expect(new URL(res.headers.get('location') ?? '').searchParams.get('state')).not.toContain('~')
  })
})

describe('the test seam (testSignIn)', () => {
  const seam = () =>
    config({ testSignIn: true, sql: testDatabase({ sql: [SIGN_IN_SQL, TEST_SIGN_IN_SQL] }) })
  const asTest = (body: unknown) =>
    new Request(`${ORIGIN}${AUTH_PATHS.testSignIn}`, {
      method: 'POST',
      headers: { origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })

  test('is not answered unless the site turns it on', async () => {
    expect(await createAuth(config()).handle(asTest({}))).toBeNull()
  })

  test('signs up once, signs in with the same password, and names a stand-in person', async () => {
    const c = seam()
    const up = await answer(asTest({ email: 'a@test', password: 'pw', flow: 'signUp' }), c)
    expect(up.status).toBe(204)
    expect((await answer(asTest({ email: 'a@test', password: 'pw' }), c)).status).toBe(409)
    expect(
      (await answer(asTest({ email: 'a@test', password: 'no', flow: 'signIn' }), c)).status
    ).toBe(401)
    const back = await answer(asTest({ email: 'a@test', password: 'pw', flow: 'signIn' }), c)
    const session = back.headers.get('set-cookie')?.split(';')[0] ?? ''
    const who = (await createAuth(c).identityOf(get('/', session))) as Identity
    expect(who.discordId).toMatch(/^test:[0-9a-f]{64}$/)
    expect(who.admin).toBe(false)
    expect((await answer(asTest({ email: '', password: 'pw' }), c)).status).toBe(400)
  })

  test('a sign-up that loses a race for its email is a 409, not a 500', async () => {
    const c = seam()
    await answer(asTest({ email: 'b@test', password: 'pw', flow: 'signUp' }), c)
    // The other sign-up saved after this one looked for the email, before it inserted.
    const blind = new Set(['select secret', 'select account_id'])
    let inserts = 0
    const lost = {
      ...c,
      sql: {
        run: (query: string, ...bindings: (string | number | null)[]): Promise<void> => {
          if (query.includes('insert into accounts')) inserts++
          return c.sql.run(query, ...bindings)
        },
        all: c.sql.all.bind(c.sql),
        first: <Row>(
          query: string,
          ...bindings: (string | number | null)[]
        ): Promise<Row | null> => {
          const look = [...blind].find(q => query.startsWith(q))
          if (look === undefined) return c.sql.first<Row>(query, ...bindings)
          blind.delete(look)
          return Promise.resolve(null)
        }
      }
    }
    const res = await answer(asTest({ email: 'b@test', password: 'pw', flow: 'signUp' }), lost)
    expect(res.status).toBe(409)
    expect(inserts).toBe(1)
    expect(blind.size).toBe(0)
  })

  test('other methods are a 405 once it is on; HEAD and OPTIONS are the site’s', async () => {
    const res = await answer(get(AUTH_PATHS.testSignIn ?? ''), seam())
    expect(res.status).toBe(405)
    for (const method of ['HEAD', 'OPTIONS'])
      for (const path of [AUTH_PATHS.testSignIn, AUTH_PATHS.signOut])
        expect(
          await createAuth(seam()).handle(new Request(`${ORIGIN}${path}`, { method }))
        ).toBeNull()
  })

  test('from the Activity’s frame, its session is partitioned', async () => {
    const c = { ...seam(), activity: true }
    const res = await answer(
      new Request(`${ORIGIN}${AUTH_PATHS.testSignIn}`, {
        method: 'POST',
        headers: { origin: activityOrigin('client'), 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'c@test', password: 'pw', flow: 'signUp' })
      }),
      c
    )
    expect(res.headers.get('set-cookie')).toContain('Partitioned')
  })
})

test('discordAvatar: the CDN image, an animated one, or Discord’s default', () => {
  expect(discordAvatar({ id: '1', username: 'a', avatar: 'abc' })).toBe(
    'https://cdn.discordapp.com/avatars/1/abc.png'
  )
  expect(discordAvatar({ id: '1', username: 'a', avatar: 'a_abc' })).toEndWith('.gif')
  expect(discordAvatar({ id: '1', username: 'a', discriminator: '7' })).toBe(
    'https://cdn.discordapp.com/embed/avatars/2.png'
  )
})
