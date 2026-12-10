/**
 * Error reporting for a site's Cloudflare Worker, and the endpoint that brings
 * the browser's errors into it.
 *
 * Workers Issues is the error tracker. With `observability.issues` on in
 * `wrangler.jsonc`, Issues records an uncaught exception, a `5xx` the Worker
 * returns and any `console.error`, and groups them, with no SDK. So a Worker
 * reports a handled error by logging it ({@link reportError}).
 *
 * Cloudflare has no browser error tracking, so the site's pages post their
 * errors to the Worker ({@link handleErrorReport}, at {@link ERROR_REPORT_PATH}),
 * which logs each one as an `Error` so Issues groups it like the Worker's own.
 *
 * Never logged: a page's query or hash, what a player wrote, an address.
 */

/**
 * Report an error the Worker caught and turned into an answer. Logging at
 * error level is what makes Issues record it. `context` holds only what
 * identifies the failing step, never what a player wrote; its own `message`
 * wins over the error's headline.
 */
export function reportError(error: unknown, context?: Record<string, unknown>): void {
  // The first line rides along as `message`, which Workers Logs shows as the
  // event's message; a message that spans lines would otherwise show only frames.
  const headline = error instanceof Error ? { message: headlineOf(error) } : {}
  console.error(error, { ...headline, ...context })
}

/** `${name}: ${message}` on one line, as a stack opens with it, clipped to 1000 characters. */
export function headlineOf(error: Error): string {
  // Split and trimmed rather than a whitespace regex, which backtracks on long runs of spaces.
  const text = `${error.name}: ${error.message}`
    .split('\n')
    .map(line => line.trim())
    .join(' ')
  return text.length > 1_000 ? `${text.slice(0, 1_000)}…` : text
}

/** A Workers rate limiting binding (`ratelimits` in `wrangler.jsonc`). */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>
}

/** Where the browser posts its errors: same origin, so CSP `connect-src 'self'` allows it. */
export const ERROR_REPORT_PATH = '/__errors'

/** The largest report the endpoint reads; the browser clips well under it. */
export const MAX_REPORT_BYTES: number = 16 * 1024

/** What the browser posts (`@srdtown/worker/errors/browser`). */
export interface ErrorReport {
  name: string
  message: string
  stack?: string | undefined
  /** The page, without its query or hash. */
  url?: string | undefined
  /** The deployed commit. */
  release?: string | undefined
  context?: Record<string, unknown> | undefined
  tags?: Record<string, string> | undefined
  /**
   * A stable name for a condition whose message varies per event (a request
   * id, a bundle hash). It becomes the logged error's message, so Issues
   * groups every event of the condition together.
   */
  fingerprint?: string[] | undefined
}

function noStore(status: number, headers?: Record<string, string>): Response {
  return new Response(null, { status, headers: { 'cache-control': 'no-store', ...headers } })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stringRecord(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) return undefined
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string'
  )
  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

/** A URL up to its query or hash. The scheme is bounded and starts a word, so a long run of letters costs linear time. */
const URL_HEAD = /(?<![a-z0-9+.-])[a-z][a-z0-9+.-]{0,30}:\/\/[^\s)'"?#]*/gi

/** A stack frame's `:line:column` (or `:line`), where it starts. */
const POSITION = /:\d+(?::\d+)?/y

/** Where a URL may end: before a space, a bracket, a quote, `,`, `;`, a closing `.`, or the end. */
function endsAt(text: string, at: number): boolean {
  if (at >= text.length) return true
  const char = text[at] ?? ''
  if (/[\s)'",;]/.test(char)) return true
  return char === '.' && (at + 1 >= text.length || /\s/.test(text[at + 1] ?? ''))
}

/** A frame position at `at` that ends the URL there, longest first. */
function positionAt(text: string, at: number): string | undefined {
  POSITION.lastIndex = at
  const found = POSITION.exec(text)?.[0]
  if (found === undefined) return undefined
  if (endsAt(text, at + found.length)) return found
  const line = /^:\d+/.exec(found)?.[0]
  return line !== undefined && line !== found && endsAt(text, at + line.length) ? line : undefined
}

/**
 * `text` with the query and hash taken off every URL in it, a stack frame's
 * `:line:column` kept: a page's query or hash can carry an invite or a token.
 * Every character is read a bounded number of times, so a hostile post costs
 * linear time.
 */
export function bareUrls(text: string): string {
  let out = ''
  let from = 0
  URL_HEAD.lastIndex = 0
  for (let head = URL_HEAD.exec(text); head !== null; head = URL_HEAD.exec(text)) {
    const cut = head.index + head[0].length
    if (text[cut] !== '?' && text[cut] !== '#') continue
    // The query runs to the first place the URL may end, keeping a frame position there.
    let at = cut + 1
    let kept = ''
    for (; ; at++) {
      const position = positionAt(text, at)
      if (position !== undefined) {
        kept = position
        at += position.length
        break
      }
      if (endsAt(text, at)) break
    }
    out += `${text.slice(from, cut)}${kept}`
    from = at
    URL_HEAD.lastIndex = at
  }
  return out + text.slice(from)
}

/** The page without its query or hash, whatever the browser sent. */
function bareUrl(value: unknown): string | undefined {
  return optionalString(value)?.replace(/[?#].*$/, '')
}

/** As the browser clips them; the server clips again, so a hand-made post is bounded too. */
const MAX_MESSAGE_CHARS = 1_000
const MAX_STACK_CHARS = 8_000
const MAX_CONTEXT_CHARS = 2_000

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text
}

function stackOf(value: unknown): string | undefined {
  const stack = optionalString(value)
  return stack === undefined ? undefined : bareUrls(clip(stack, MAX_STACK_CHARS))
}

/** The context within its budget, its URLs bare; otherwise a clipped copy. */
function boundedContext(value: unknown): Record<string, unknown> | undefined {
  if (!isRecord(value)) return undefined
  const json = JSON.stringify(bareValues(value))
  if (json.length > MAX_CONTEXT_CHARS) return { truncated: clip(json, MAX_CONTEXT_CHARS) }
  return JSON.parse(json) as Record<string, unknown>
}

/** Every string inside `value`, keys too, at any depth, with its URLs bare. */
function bareValues(value: unknown): unknown {
  if (typeof value === 'string') return bareUrls(value)
  if (Array.isArray(value)) return value.map(bareValues)
  if (isRecord(value))
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [bareUrls(key), bareValues(inner)])
    )
  return value
}

/** A posted body as an {@link ErrorReport}, or `null` when it is not one. */
export function parseErrorReport(value: unknown): ErrorReport | null {
  if (!isRecord(value) || typeof value.message !== 'string') return null
  const fingerprint = Array.isArray(value.fingerprint)
    ? value.fingerprint.filter((part): part is string => typeof part === 'string')
    : []
  return {
    name: optionalString(value.name) ?? 'Error',
    message: bareUrls(clip(value.message, MAX_MESSAGE_CHARS)),
    stack: stackOf(value.stack),
    url: bareUrl(value.url),
    release: optionalString(value.release),
    context: boundedContext(value.context),
    tags: stringRecord(value.tags),
    fingerprint: fingerprint.length > 0 ? fingerprint : undefined
  }
}

/** An `Error` standing in for one thrown in the browser, so Issues reads it as the Worker's own. */
function remoteError(name: string, message: string, stack: string | undefined): Error {
  const error = new Error(message)
  error.name = name
  error.stack = stack ?? `${name}: ${message}`
  return error
}

function errorOfReport(report: ErrorReport): Error {
  if (report.fingerprint) return remoteError(report.name, report.fingerprint.join(' '), undefined)
  return remoteError(report.name, report.message, report.stack)
}

/** Whether the limiter lets this address report. A limiter that fails lets it, never a `5xx`. */
async function allowed(request: Request, limiter: RateLimiter): Promise<boolean> {
  const key = request.headers.get('cf-connecting-ip') ?? 'unknown'
  try {
    return (await limiter.limit({ key })).success
  } catch (error) {
    reportError(error, { step: 'error-report-limit' })
    return true
  }
}

/**
 * The body as text, or `null` once it passes `max` bytes. Counted as it
 * arrives, so a chunked body with no `content-length` is never read in full.
 */
async function readBounded(request: Request, max: number): Promise<string | null> {
  if (request.body === null) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.byteLength
  }
  return new TextDecoder().decode(bytes)
}

export interface ErrorReportOptions {
  /** Which app sent it, logged with each report. */
  app: string
  /** A per-address rate limit. The address is its key only and is never logged. */
  limiter?: RateLimiter | undefined
}

/**
 * Answer the browser's error report: log it as an error, answer `204`. Never a
 * `5xx`, which Issues would record as a failure of this endpoint. Bounded by
 * the body's size, its shape and, when bound, a per-address rate limit.
 */
export async function handleErrorReport(
  request: Request,
  options: ErrorReportOptions
): Promise<Response> {
  if (request.method !== 'POST') return noStore(405, { allow: 'POST' })

  if (options.limiter && !(await allowed(request, options.limiter))) return noStore(429)

  if (Number(request.headers.get('content-length') ?? 0) > MAX_REPORT_BYTES) return noStore(413)
  let body: string | null
  try {
    body = await readBounded(request, MAX_REPORT_BYTES)
  } catch {
    // The upload was cut off (a tab closing mid-beacon): not a report.
    return noStore(400)
  }
  if (body === null) return noStore(413)

  let report: ErrorReport | null
  try {
    report = parseErrorReport(JSON.parse(body))
  } catch {
    // Not JSON: not a report, and nothing worth logging.
    report = null
  }
  if (report === null) return noStore(400)

  const error = errorOfReport(report)
  console.error(error, {
    source: 'browser',
    app: options.app,
    url: report.url,
    release: report.release,
    tags: report.tags,
    context: report.context,
    // A fingerprinted error is logged under its fingerprint; its own message and stack ride along.
    // Otherwise the headline is the message, as `reportError` logs it: without it Workers Logs
    // showed a browser error's first stack frame (` at nc (…app.js:6:36149)`) as its message.
    ...(report.fingerprint
      ? { message: report.message, stack: report.stack }
      : { message: headlineOf(error) }),
    userAgent: request.headers.get('user-agent') ?? undefined
  })
  return noStore(204)
}
