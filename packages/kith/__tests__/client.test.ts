import { describe, expect, test } from 'bun:test'
import doc from '../openapi.json'
import { KithError, kithClient } from '../src/index'

type Seen = { method: string; url: string; headers: Headers; body: string }

function fake(status: number, answer: unknown, seen: Seen[] = []) {
  return {
    seen,
    fetch: async (request: Request): Promise<Response> => {
      seen.push({
        method: request.method,
        url: request.url,
        headers: request.headers,
        body: await request.text()
      })
      return new Response(typeof answer === 'string' ? answer : JSON.stringify(answer), { status })
    }
  }
}

describe('kithClient', () => {
  test('reads from kith.town by default, ids escaped', async () => {
    const f = fake(200, { id: 'c1' })
    const client = kithClient({ fetch: f.fetch })
    await client.campaign('a/b c')
    expect(f.seen[0]).toMatchObject({
      method: 'GET',
      url: 'https://kith.town/api/v1/campaigns/a%2Fb%20c'
    })
  })

  test('writes JSON to the route the contract names', async () => {
    const f = fake(200, { intent: 'in', session: null })
    const client = kithClient({
      baseUrl: 'https://kith.test/api/v1/',
      fetch: f.fetch,
      headers: { 'x-a': '1', 'Content-Type': 'text/plain' }
    })
    expect(await client.rsvp('s1', { intent: 'in', note: 'late' })).toEqual({
      intent: 'in',
      session: null
    })
    const [sent] = f.seen
    expect(sent).toMatchObject({ method: 'PUT', url: 'https://kith.test/api/v1/sessions/s1/rsvp' })
    expect(sent?.headers.get('content-type')).toBe('application/json')
    expect(sent?.headers.get('x-a')).toBe('1')
    expect(JSON.parse(sent?.body ?? '')).toEqual({ intent: 'in', note: 'late' })
  })

  test('throws a refusal as a KithError with its code', async () => {
    const client = kithClient({
      fetch: fake(404, { error: { code: 'not_found', message: 'No such campaign.' } }).fetch
    })
    const error = await client.campaign('nope').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(KithError)
    expect(error).toMatchObject({ status: 404, code: 'not_found', message: 'No such campaign.' })
  })

  test('names something else in the way by its status', async () => {
    const gateway = await kithClient({ fetch: fake(502, '<html>Bad gateway</html>').fetch })
      .me()
      .catch((e: unknown) => e)
    expect(gateway).toMatchObject({ status: 502, code: 'internal' })
    const odd = await kithClient({
      fetch: fake(418, { error: { code: 'teapot', message: 'x' } }).fetch
    })
      .me()
      .catch((e: unknown) => e)
    expect(odd).toMatchObject({ status: 418, code: 'invalid' })
    const limited = await kithClient({ fetch: fake(429, '').fetch })
      .me()
      .catch((e: unknown) => e)
    expect(limited).toMatchObject({ status: 429, code: 'rate_limited' })
  })

  test('refuses a relative base off a page, rather than failing on every call', () => {
    expect(() => kithClient({ baseUrl: '/api/v1' })).toThrow(/relative baseUrl/)
  })
})

describe('the contract', () => {
  test('covers every route the client calls, and every error code it knows', async () => {
    const f = fake(200, {})
    const client = kithClient({ baseUrl: 'https://kith.test/api/v1', fetch: f.fetch })
    await Promise.all([
      client.me(),
      client.circle('x'),
      client.agenda(),
      client.campaigns(),
      client.campaign('x'),
      client.roster('x'),
      client.campaignSessions('x'),
      client.session('x'),
      client.gameDays(),
      client.gameDay('x'),
      client.poll('x'),
      client.rsvp('x', { intent: 'out' }),
      client.seat('x', { action: 'seat' }),
      client.answerPoll('x', { dates: [] }),
      client.directory()
    ])
    const routes = doc.paths as Record<string, Record<string, unknown>>
    for (const sent of f.seen) {
      const path = new URL(sent.url).pathname
        .replace('/api/v1', '')
        .replace(/\/x(?=\/|$)/g, '/{id}')
      expect(routes[path]?.[sent.method.toLowerCase()], `${sent.method} ${path}`).toBeDefined()
    }
    const codes = doc.components.schemas.Error.properties.error.properties.code.enum
    for (const code of codes) {
      const known: unknown = await kithClient({
        fetch: fake(400, { error: { code, message: 'm' } }).fetch
      })
        .me()
        .catch((e: KithError) => e.code)
      expect(known).toBe(code)
    }
  })
})
