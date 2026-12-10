import { describe, expect, test } from 'bun:test'
import { cspDirective, cspProblems, wiringProblems, wranglerProblems } from '../src/errors/check'

describe('wranglerProblems', () => {
  test('a Worker with logs, Issues and source maps on has none', () => {
    expect(
      wranglerProblems('apps/web', {
        observability: { enabled: true, issues: { enabled: true } },
        upload_source_maps: true
      })
    ).toEqual([])
  })

  test('names each missing setting', () => {
    const problems = wranglerProblems('apps/web', {})
    expect(problems).toHaveLength(3)
    expect(problems.join('\n')).toContain('observability.issues')
    expect(problems.join('\n')).toContain('upload_source_maps')
  })
})

const GOOD = `/*
  # comment lines are skipped
  Content-Security-Policy: default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com
`

describe('cspProblems', () => {
  test('reads a directive', () => {
    expect(
      cspDirective("default-src 'self'; connect-src 'self' https://a.test", 'connect-src')
    ).toEqual(["'self'", 'https://a.test'])
    expect(cspDirective("img-src 'self'", 'connect-src')).toBeNull()
  })

  test('directive names are case-insensitive, and a fetch directive falls back to default-src', () => {
    expect(cspDirective("Connect-Src 'self'", 'connect-src')).toEqual(["'self'"])
    expect(cspDirective("default-src 'self'", 'connect-src')).toEqual(["'self'"])
  })

  test('a lower-case header with only default-src passes', () => {
    const headers =
      "content-security-policy: default-src 'self' https://static.cloudflareinsights.com https://cloudflareinsights.com"
    expect(cspProblems('_headers', headers)).toEqual([])
  })

  test('a script-src-elem that leaves the beacon out is caught', () => {
    const headers = GOOD.replace('connect-src', "script-src-elem 'self'; connect-src")
    expect(cspProblems('_headers', headers)).toEqual([
      '_headers: CSP script-src-elem does not allow https://static.cloudflareinsights.com, so Web Analytics records nothing'
    ])
  })

  test('every policy in the file is checked, not only the first', () => {
    const headers = `${GOOD}\n/app/*\n  Content-Security-Policy: connect-src https://a.test`
    expect(cspProblems('_headers', headers)).toContain(
      "_headers: CSP connect-src does not allow 'self', so error reports are blocked"
    )
  })

  test('a policy that admits reports and Web Analytics passes', () => {
    expect(cspProblems('public/_headers', GOOD)).toEqual([])
  })

  test('a connect-src without self blocks reports', () => {
    const headers = GOOD.replace("connect-src 'self'", 'connect-src')
    expect(cspProblems('public/_headers', headers)).toEqual([
      "public/_headers: CSP connect-src does not allow 'self', so error reports are blocked"
    ])
  })

  test('no connect-src at all is one problem', () => {
    expect(cspProblems('public/_headers', "Content-Security-Policy: img-src 'self'")).toEqual([
      'public/_headers: a Content-Security-Policy has no connect-src: error reports are unguarded'
    ])
  })

  test('Web Analytics can be left out', () => {
    const headers = "Content-Security-Policy: connect-src 'self'"
    expect(cspProblems('public/_headers', headers)).toHaveLength(2)
    expect(cspProblems('public/_headers', headers, { webAnalytics: false })).toEqual([])
  })

  test('a commented-out policy does not count', () => {
    expect(cspProblems('_headers', "# Content-Security-Policy: connect-src 'self'")).toHaveLength(1)
  })
})

describe('wiringProblems', () => {
  const sources = {
    module: { path: 'src/lib/observability.ts', code: 'post(ERROR_REPORT_PATH)' },
    entries: [{ path: 'src/main.ts', code: 'initBrowserObservability()' }],
    worker: { path: 'src/worker.ts', code: 'return handleErrorReport(request, opts)' }
  }

  test('wired end to end, nothing to say', () => {
    expect(wiringProblems(sources)).toEqual([])
  })

  test('an entry that never calls init, a missing module and an unrouted Worker', () => {
    expect(
      wiringProblems({
        module: { path: 'src/lib/observability.ts', code: null },
        entries: [{ path: 'src/main.ts', code: 'start()' }],
        worker: { path: 'src/worker.ts', code: 'return new Response()' }
      })
    ).toEqual([
      'observability module missing at src/lib/observability.ts',
      'src/main.ts never calls initBrowserObservability()',
      'src/worker.ts never calls handleErrorReport(), so browser errors reach nothing'
    ])
  })

  test('an init name is matched literally', () => {
    const entries = [{ path: 'src/main.ts', code: 'observabilityXinit()' }]
    expect(wiringProblems({ ...sources, entries, initCall: 'observability.init' })).toHaveLength(1)
    const dotted = [{ path: 'src/main.ts', code: 'observability.init()' }]
    expect(wiringProblems({ ...sources, entries: dotted, initCall: 'observability.init' })).toEqual(
      []
    )
  })

  test('a site can name its own init', () => {
    const entries = [{ path: 'src/main.ts', code: 'startReporting()' }]
    expect(wiringProblems({ ...sources, entries, initCall: 'startReporting' })).toEqual([])
  })
})
