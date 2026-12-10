import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { bareUrls, handleErrorReport, reportError } from '../src/errors/server'

/**
 * Workers Issues records what a Worker logs with `console.error`, so what these
 * assert is exactly what reaches it: the arguments `console.error` was called
 * with. The spy swallows the output.
 */
let logged: unknown[][] = []
let spy: ReturnType<typeof spyOn>

beforeEach(() => {
  logged = []
  spy = spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    logged.push(args)
  })
})

afterEach(() => {
  spy.mockRestore()
})

describe('reportError', () => {
  test('logs the error and its context at error level', () => {
    const boom = new Error('r2 down')
    reportError(boom, { op: 'r2.get' })
    expect(logged).toEqual([[boom, { message: 'Error: r2 down', op: 'r2.get' }]])
  })

  test('puts a many-line message on one line, where Workers Logs shows it', () => {
    const refused = Object.assign(new Error('Invalid Form Body\ncontent[BASE_TYPE]: refused'), {
      name: 'DiscordAPIError[50035]'
    })
    reportError(refused, { op: 'patch-original' })
    expect(logged[0]?.[1]).toEqual({
      message: 'DiscordAPIError[50035]: Invalid Form Body content[BASE_TYPE]: refused',
      op: 'patch-original'
    })
  })

  test('a message of the caller’s own wins', () => {
    reportError(new Error('x'), { message: 'mine' })
    expect(logged[0]?.[1]).toEqual({ message: 'mine' })
  })

  test('logs an empty context rather than undefined', () => {
    reportError('bare')
    expect(logged).toEqual([['bare', {}]])
  })
})

function post(body: string, headers: Record<string, string> = {}): Request {
  return new Request('https://site.example/__errors', { method: 'POST', body, headers })
}

describe('handleErrorReport', () => {
  test('logs a report as an Error carrying the browser’s name, message and stack', async () => {
    const res = await handleErrorReport(
      post(
        JSON.stringify({
          name: 'TypeError',
          message: 'x is undefined',
          stack: 'TypeError: x is undefined\n    at a (https://site.example/assets/i-ABC.js:1:2)',
          url: 'https://site.example/spells/gloamlight/',
          release: 'abc123',
          context: { where: 'island' },
          tags: { handler: 'error' }
        }),
        { 'user-agent': 'test-agent' }
      ),
      { app: 'srd' }
    )

    expect(res.status).toBe(204)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const [error, context] = logged[0] as [Error, Record<string, unknown>]
    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('TypeError')
    expect(error.message).toBe('x is undefined')
    expect(error.stack).toContain('i-ABC.js:1:2')
    expect(context).toEqual({
      source: 'browser',
      app: 'srd',
      url: 'https://site.example/spells/gloamlight/',
      release: 'abc123',
      tags: { handler: 'error' },
      context: { where: 'island' },
      message: 'TypeError: x is undefined',
      userAgent: 'test-agent'
    })
  })

  test('a fingerprinted report is logged under its fingerprint, the message kept as context', async () => {
    // A message with a request id in it would group one condition as many.
    const res = await handleErrorReport(
      post(
        JSON.stringify({
          message: 'games.create failed [request 1b66]',
          fingerprint: ['server-defect', 'games.create']
        })
      ),
      { app: 'app' }
    )

    expect(res.status).toBe(204)
    const [error, context] = logged[0] as [Error, Record<string, unknown>]
    expect(error.name).toBe('Error')
    expect(error.message).toBe('server-defect games.create')
    expect(error.stack).toBe('Error: server-defect games.create')
    expect(context.message).toBe('games.create failed [request 1b66]')
  })

  test('answers 405 to anything but POST, and logs nothing', async () => {
    const res = await handleErrorReport(new Request('https://site.example/__errors'), {
      app: 'srd'
    })
    expect(res.status).toBe(405)
    expect(res.headers.get('allow')).toBe('POST')
    expect(logged).toEqual([])
  })

  test.each([
    ['not JSON', 'not json'],
    ['not an object', '[1, 2]'],
    ['no message', '{"name":"Error"}']
  ])('answers 400 to a body that is %s, and logs nothing', async (_, body) => {
    const res = await handleErrorReport(post(body), { app: 'srd' })
    expect(res.status).toBe(400)
    expect(logged).toEqual([])
  })

  test('answers 413 to an oversized body', async () => {
    const res = await handleErrorReport(post(JSON.stringify({ message: 'x'.repeat(20_000) })), {
      app: 'srd'
    })
    expect(res.status).toBe(413)
    expect(logged).toEqual([])
  })

  test('answers 429 when the address is over its limit, keyed by the client address', async () => {
    const keys: string[] = []
    const limiter = {
      limit: async ({ key }: { key: string }) => {
        keys.push(key)
        return { success: false }
      }
    }
    const res = await handleErrorReport(
      post('{"message":"x"}', { 'cf-connecting-ip': '203.0.113.7' }),
      { app: 'srd', limiter }
    )
    expect(res.status).toBe(429)
    expect(keys).toEqual(['203.0.113.7'])
    expect(logged).toEqual([])
  })

  test('answers 413 to a chunked body past the limit, without reading it all', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(4096))
    let pulled = 0
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1
        if (pulled > 100) controller.close()
        else controller.enqueue(chunk)
      }
    })
    const request = new Request('https://site.example/__errors', { method: 'POST', body })
    const res = await handleErrorReport(request, { app: 'srd' })
    expect(res.status).toBe(413)
    expect(pulled).toBeLessThan(10)
  })

  test('counts the size in bytes, not characters', async () => {
    const message = '\u{1F3B2}'.repeat(5_000) // 10 000 UTF-16 units, 20 000 bytes
    const res = await handleErrorReport(post(JSON.stringify({ message })), { app: 'srd' })
    expect(res.status).toBe(413)
  })

  test('a limiter that fails lets the report through rather than answering 5xx', async () => {
    const limiter = {
      limit: async () => {
        throw new Error('binding down')
      }
    }
    const res = await handleErrorReport(post('{"message":"x"}'), { app: 'srd', limiter })
    expect(res.status).toBe(204)
  })

  test('a fingerprinted report keeps its stack alongside', async () => {
    await handleErrorReport(
      post(JSON.stringify({ message: 'm [req 1]', stack: 'Error: m\n  at f', fingerprint: ['f'] })),
      { app: 'srd' }
    )
    const [error, context] = logged.at(-1) as [Error, Record<string, unknown>]
    expect(error.message).toBe('f')
    expect(context.stack).toBe('Error: m\n  at f')
  })

  test('drops fields of the wrong type rather than refusing the report', async () => {
    const res = await handleErrorReport(
      post(
        JSON.stringify({ message: 'm', name: 7, tags: { ok: 'yes', bad: 1 }, fingerprint: [1] })
      ),
      { app: 'srd' }
    )
    expect(res.status).toBe(204)
    const [error, context] = logged[0] as [Error, Record<string, unknown>]
    expect(error.name).toBe('Error')
    expect(error.message).toBe('m')
    expect(context.tags).toEqual({ ok: 'yes' })
  })
})

describe('bareUrls', () => {
  test('takes the query and hash off each URL, keeping a frame position', () => {
    expect(bareUrls('global code@https://site.example/play?invite=abc#token:1:16')).toBe(
      'global code@https://site.example/play:1:16'
    )
    expect(
      bareUrls('at f (https://site.example/a.js?v=2:3:4)\nat g (https://site.example/b.js:5:6)')
    ).toBe('at f (https://site.example/a.js:3:4)\nat g (https://site.example/b.js:5:6)')
    expect(bareUrls('failed to load https://site.example/x?token=1 then')).toBe(
      'failed to load https://site.example/x then'
    )
  })

  test('a posted stack and message come out bare', async () => {
    await handleErrorReport(
      post(
        JSON.stringify({
          message: 'at https://site.example/?a=1',
          stack: 'f@https://site.example/p#t:1:2'
        })
      ),
      { app: 'srd' }
    )
    const [error] = logged.at(-1) as [Error]
    expect(error.message).toBe('at https://site.example/')
    expect(error.stack).toBe('f@https://site.example/p:1:2')
  })
})

describe('hostile posts', () => {
  test('a long run of letters is cheap', () => {
    const start = performance.now()
    bareUrls('a'.repeat(16_000))
    expect(performance.now() - start).toBeLessThan(20)
  })

  test('a long run of URLs with no query, or one long query, is cheap', () => {
    // Linear, not quadratic: the old regex took seconds on the first.
    const start = performance.now()
    bareUrls('a://'.repeat(50_000))
    bareUrls(`a://x?${':1'.repeat(100_000)}x`)
    expect(performance.now() - start).toBeLessThan(500)
  })

  test('a query after a non-URL is left alone; the next URL is still bared', () => {
    expect(bareUrls('https://x.test/a?t=1,why?https://y.test/b#c')).toBe(
      'https://x.test/a,why?https://y.test/b'
    )
  })

  test('quotes and punctuation after a URL survive', () => {
    expect(bareUrls('Failed to fetch "https://x.test/a?t=1", retrying')).toBe(
      'Failed to fetch "https://x.test/a", retrying'
    )
    expect(bareUrls('see https://x.test/a?t=1. Then')).toBe('see https://x.test/a. Then')
  })

  test('a body cut off mid-upload answers 400, never 5xx', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error('connection reset'))
      }
    })
    const res = await handleErrorReport(
      new Request('https://site.example/__errors', { method: 'POST', body }),
      { app: 'srd' }
    )
    expect(res.status).toBe(400)
  })

  test('a posted context is bounded and its URLs bare', async () => {
    await handleErrorReport(
      post(JSON.stringify({ message: 'm', context: { href: 'https://site.example/p?invite=1' } })),
      { app: 'srd' }
    )
    const [, context] = logged.at(-1) as [Error, Record<string, unknown>]
    expect(context.context).toEqual({ href: 'https://site.example/p' })
    await handleErrorReport(
      post(JSON.stringify({ message: 'm', context: { big: 'x'.repeat(5_000) } })),
      { app: 'srd' }
    )
    const [, big] = logged.at(-1) as [Error, Record<string, Record<string, string>>]
    expect(Object.keys(big.context ?? {})).toEqual(['truncated'])
  })
})

test('a context string with a quoted query still parses', async () => {
  const res = await handleErrorReport(
    post(JSON.stringify({ message: 'm', context: { href: 'http://x.test/?a="b"' } })),
    { app: 'srd' }
  )
  expect(res.status).toBe(204)
})
