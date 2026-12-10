/**
 * The repo half of "can an error be reported at all?". Workers Issues needs
 * nothing in a Worker's code, so the ways to go blind are all wiring: a
 * Worker without Issues on, a page that never starts its reporter, a Worker
 * that never routes the report, a CSP that blocks it before it leaves the
 * page. Each looks exactly like a healthy site with no errors.
 *
 * Each function takes what a site's gate read from disk and returns one line
 * per problem, an empty list when the wiring holds. Hand TypeScript in as
 * parsed code (e.g. `new Bun.Transpiler().transformSync`), never raw text, so a
 * call that is commented out does not count.
 */

import { ERROR_REPORT_PATH } from './server'

/** The slice of a `wrangler.jsonc` the check reads. */
export interface WranglerObservability {
  observability?: { enabled?: boolean; issues?: { enabled?: boolean } }
  upload_source_maps?: boolean
}

/** A Worker whose errors would reach nothing: one line per missing setting. */
export function wranglerProblems(app: string, config: WranglerObservability): string[] {
  const problems: string[] = []
  if (config.observability?.enabled !== true)
    problems.push(`${app}: wrangler.jsonc does not turn on "observability" (Workers Logs)`)
  if (config.observability?.issues?.enabled !== true)
    problems.push(
      `${app}: wrangler.jsonc does not turn on "observability.issues", so its errors are grouped by nothing`
    )
  if (config.upload_source_maps !== true)
    problems.push(
      `${app}: wrangler.jsonc does not set "upload_source_maps", so its issues point at the bundle`
    )
  return problems
}

/** Where the browser looks when a directive is missing, in order. */
const FALLBACKS: Readonly<Record<string, readonly string[]>> = {
  'script-src-elem': ['script-src', 'default-src'],
  'script-src-attr': ['script-src', 'default-src']
}

/**
 * The source list of a policy's `name` directive, or `null` when it has none.
 * Directive names are case-insensitive; a fetch directive the policy leaves
 * out falls back to `default-src`, as the browser does.
 */
export function cspDirective(policy: string, name: string): string[] | null {
  const directives = policy.split(';').map(part => part.trim().split(/\s+/))
  const named = (wanted: string) =>
    directives.find(([directiveName]) => directiveName?.toLowerCase() === wanted)
  const wanted = name.toLowerCase()
  const chain = FALLBACKS[wanted] ?? (wanted.endsWith('-src') ? ['default-src'] : [])
  for (const candidate of [wanted, ...chain]) {
    const directive = named(candidate)
    if (directive) return directive.slice(1)
  }
  return null
}

/**
 * Cloudflare Web Analytics' two origins, by the directive that must allow
 * each: the edge-injected beacon loads from the first and posts to the second.
 */
export const WEB_ANALYTICS_SOURCES: readonly (readonly [string, string])[] = [
  // A `<script>` element: `script-src-elem`, else `script-src`, else `default-src`.
  ['script-src-elem', 'https://static.cloudflareinsights.com'],
  ['connect-src', 'https://cloudflareinsights.com']
]

export interface CspOptions {
  /** Also require Cloudflare Web Analytics' origins. Default `true`. */
  webAnalytics?: boolean | undefined
}

/**
 * Problems with a `_headers` file's Content-Security-Policy: its `connect-src`
 * must name `'self'` (where reports post; the check asks for the keyword itself), and (unless turned off) admit the
 * Web Analytics beacon, which the edge injects so nothing in the source names it.
 */
export function cspProblems(path: string, headers: string, options: CspOptions = {}): string[] {
  const policies = headers
    .split('\n')
    .filter(line => !line.trim().startsWith('#'))
    .map(line => line.match(/^\s*Content-Security-Policy\s*:\s*(.*)$/i)?.[1])
    .filter((policy): policy is string => policy !== undefined)
  if (policies.length === 0)
    return [`${path} declares no Content-Security-Policy: error reports are unguarded`]
  const problems = new Set<string>()
  for (const policy of policies) {
    const connectSrc = cspDirective(policy, 'connect-src')
    if (connectSrc === null) {
      problems.add(
        `${path}: a Content-Security-Policy has no connect-src: error reports are unguarded`
      )
      continue
    }
    if (!connectSrc.includes("'self'"))
      problems.add(`${path}: CSP connect-src does not allow 'self', so error reports are blocked`)
    if (options.webAnalytics ?? true) {
      for (const [name, source] of WEB_ANALYTICS_SOURCES) {
        if (!(cspDirective(policy, name) ?? []).includes(source))
          problems.add(
            `${path}: CSP ${name} does not allow ${source}, so Web Analytics records nothing`
          )
      }
    }
  }
  return [...problems]
}

/** The parsed source of the files the browser half of reporting runs through. */
export interface WiringSources {
  /** The site's observability module. */
  module: { path: string; code: string | null }
  /** Every entry that must call `init`, by path. */
  entries: readonly { path: string; code: string | null }[]
  /** The Worker module that routes requests. */
  worker: { path: string; code: string | null }
  /** The call each entry must make. Default `initBrowserObservability`. */
  initCall?: string | undefined
}

/** Whether `code` calls `name(`, the name matched literally. */
function calls(code: string, name: string): boolean {
  const literal = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^\\w$])${literal}\\(`).test(code)
}

/**
 * Whether the module posts to `ERROR_REPORT_PATH`, every entry calls its init
 * (an init never called is no init) and the Worker calls `handleErrorReport`
 * (a report the Worker does not route is a 404 nobody sees).
 */
export function wiringProblems(sources: WiringSources): string[] {
  const problems: string[] = []
  const init = sources.initCall ?? 'initBrowserObservability'
  const { module, worker } = sources
  if (module.code === null) problems.push(`observability module missing at ${module.path}`)
  else if (!/\bERROR_REPORT_PATH\b/.test(module.code) && !module.code.includes(ERROR_REPORT_PATH))
    problems.push(`${module.path} does not post to ERROR_REPORT_PATH`)
  for (const entry of sources.entries) {
    if (entry.code === null) problems.push(`entry missing at ${entry.path}`)
    else if (!calls(entry.code, init)) problems.push(`${entry.path} never calls ${init}()`)
  }
  if (worker.code === null) problems.push(`no Worker routes at ${worker.path}`)
  else if (!/\bhandleErrorReport\(/.test(worker.code))
    problems.push(`${worker.path} never calls handleErrorReport(), so browser errors reach nothing`)
  return problems
}
