import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'

/** One gate: what it guards, how to fix a failure, and the command that runs it. */
export interface CheckSpec {
  /** Stable id: a positional argument, `--skip=` value and table row. */
  readonly id: string
  /** What it guards, one line, printed by `--list`. */
  readonly guards: string
  /** How to fix a failure, one line, printed under the failure banner. */
  readonly fix: string
  readonly cmd: readonly [string, ...string[]]
  /** Working directory relative to the root; the root when absent. */
  readonly cwd?: string
  /** Runs alone before the others, because it writes files they read. */
  readonly first?: boolean
  /**
   * For a `first` check: whether its failure skips the rest (the default). Set `false` when a
   * failure still leaves the files the rest read in place, so every check reports in one run.
   */
  readonly blocks?: boolean
  /** Areas (CI path filters) that make it relevant. Absent: always. */
  readonly areas?: readonly string[]
  /** The profiles that run it. */
  readonly profiles: readonly string[]
}

/** A site's whole gate list. Every caller (`check`, pre-push, CI) reads this one list. */
export interface GatesConfig {
  readonly checks: readonly CheckSpec[]
  /** Known profiles; the first is the default. `fast` also answers `--fast`. */
  readonly profiles: readonly string[]
  /** Known areas for `--areas=`; none by default. */
  readonly areas?: readonly string[]
  /**
   * Runs once before any check (never for `--list`), whatever is selected:
   * work every check needs done first, such as bringing generated files
   * current, so parallel checks never race to do it. A failure stops the run.
   */
  readonly prepare?: {
    readonly cmd: readonly [string, ...string[]]
    /** Working directory relative to the root; the root when absent. */
    readonly cwd?: string
    /** What it does, one line, printed when it fails. */
    readonly does: string
  }
}

/** A config that is wrong in itself: duplicate ids, unknown profiles or areas. */
export class GatesConfigError extends Error {
  readonly problems: readonly string[]
  constructor(problems: readonly string[]) {
    super(`Gates config is invalid:\n- ${problems.join('\n- ')}`)
    this.name = 'GatesConfigError'
    this.problems = problems
  }
}

/** Ids the CLI keeps for itself. */
const RESERVED = new Set(['hygiene'])

/** Every problem with a config, or an empty list. */
export function gatesConfigProblems(config: GatesConfig): string[] {
  const problems: string[] = []
  if (config.profiles.length === 0) problems.push('profiles is empty')
  const ids = new Set<string>()
  const areas = new Set(config.areas ?? [])
  for (const check of config.checks) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(check.id)) problems.push(`id "${check.id}" is not kebab-case`)
    if (RESERVED.has(check.id)) problems.push(`id "${check.id}" is reserved`)
    if (ids.has(check.id)) problems.push(`id "${check.id}" is listed twice`)
    ids.add(check.id)
    for (const profile of check.profiles) {
      if (!config.profiles.includes(profile)) {
        problems.push(`${check.id}: unknown profile "${profile}"`)
      }
    }
    for (const area of check.areas ?? []) {
      if (!areas.has(area)) problems.push(`${check.id}: unknown area "${area}"`)
    }
    if (check.cmd.length === 0 || check.cmd[0] === '') problems.push(`${check.id}: cmd is empty`)
    if (check.blocks !== undefined && !check.first) problems.push(`${check.id}: blocks needs first`)
  }
  if (config.prepare && (config.prepare.cmd.length === 0 || config.prepare.cmd[0] === '')) {
    problems.push('prepare: cmd is empty')
  }
  if (config.prepare && config.prepare.does.trim() === '') problems.push('prepare: does is empty')
  return problems
}

/** Checks a config and returns it unchanged; throws `GatesConfigError` naming every problem. */
export function defineGates<const T extends GatesConfig>(config: T): T {
  const problems = gatesConfigProblems(config)
  if (problems.length > 0) throw new GatesConfigError(problems)
  return config
}

/** What one run executes. */
export interface RunOptions {
  ids: string[]
  profile: string
  /** Active areas; null means every area (a local run). */
  areas: string[] | null
  skip: string[]
  jobs: number
  list: boolean
  verbose: boolean
}

/** A bad command line; the CLI exits 2. */
export class UsageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UsageError'
  }
}

const listOf = (value: string): string[] => value.split(',').filter(Boolean)

/** Reads `[ids…] --profile= --fast --areas= --skip= --jobs= --list --verbose`. */
export function parseArgs(argv: readonly string[], config: GatesConfig): RunOptions {
  const options: RunOptions = {
    ids: [],
    profile: config.profiles[0] ?? 'full',
    areas: null,
    skip: [],
    jobs: Math.max(2, Math.floor(availableParallelism() / 2)),
    list: false,
    verbose: false
  }
  const known = config.areas ?? []
  for (const arg of argv) {
    const eq = arg.indexOf('=')
    const flag = eq < 0 ? arg : arg.slice(0, eq)
    const value = eq < 0 ? '' : arg.slice(eq + 1)
    if (flag === '--profile') {
      if (!config.profiles.includes(value)) {
        throw new UsageError(`unknown profile "${value}" (known: ${config.profiles.join(', ')})`)
      }
      options.profile = value
    } else if (flag === '--fast') {
      if (!config.profiles.includes('fast')) throw new UsageError('this config has no fast profile')
      options.profile = 'fast'
    } else if (flag === '--areas') {
      const areas = listOf(value)
      const bad = areas.filter(area => !known.includes(area))
      if (bad.length > 0) {
        throw new UsageError(`unknown area(s): ${bad.join(', ')} (known: ${known.join(', ')})`)
      }
      options.areas = areas
    } else if (flag === '--skip') options.skip = listOf(value)
    else if (flag === '--jobs') {
      const n = Number(value)
      if (!/^\d+$/.test(value) || n < 1) {
        throw new UsageError(`--jobs needs a positive whole number, got "${value}"`)
      }
      options.jobs = n
    } else if (flag === '--list') options.list = true
    else if (flag === '--verbose') options.verbose = true
    else if (flag.startsWith('-')) throw new UsageError(`unknown flag ${flag}`)
    else options.ids.push(arg)
  }
  const ids = new Set(config.checks.map(check => check.id))
  const unknown = [...options.ids, ...options.skip].filter(id => !ids.has(id))
  if (unknown.length > 0) {
    throw new UsageError(`unknown check(s): ${unknown.join(', ')}. Run with --list to see them.`)
  }
  return options
}

/** The checks a run executes, in launch order. Named ids run whatever the profile. */
export function selectChecks(checks: readonly CheckSpec[], options: RunOptions): CheckSpec[] {
  return checks.filter(check => {
    if (options.skip.includes(check.id)) return false
    if (options.ids.length > 0) return options.ids.includes(check.id)
    if (!check.profiles.includes(options.profile)) return false
    if (options.areas === null || check.areas === undefined) return true
    return check.areas.some(area => options.areas?.includes(area))
  })
}

export interface CheckResult {
  readonly id: string
  /** Not run, because a `first` check it depends on failed. */
  readonly skipped?: true
  readonly code: number
  readonly seconds: number
  readonly output: string
}

/** Runs one check, collecting its output; a command that can't start exits 127. */
export function runCheck(check: CheckSpec, root: string): Promise<CheckResult> {
  const started = performance.now()
  const seconds = (): number => (performance.now() - started) / 1000
  return new Promise(resolve => {
    const [command, ...args] = check.cmd
    const chunks: Buffer[] = []
    const child = spawn(command, args, {
      cwd: join(root, check.cwd ?? '.'),
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, FORCE_COLOR: '0' }
    })
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => chunks.push(chunk))
    let settled = false
    child.on('error', error => {
      if (settled) return
      settled = true
      resolve({
        id: check.id,
        code: 127,
        seconds: seconds(),
        output: `could not start \`${check.cmd.join(' ')}\`: ${error.message}`
      })
    })
    child.on('close', (code, signal) => {
      if (settled) return
      settled = true
      const output = Buffer.concat(chunks).toString('utf8').trimEnd()
      resolve({
        id: check.id,
        code: code ?? 1,
        seconds: seconds(),
        output: signal ? `${output}\n(killed by ${signal})`.trimStart() : output
      })
    })
  })
}

/**
 * Runs `first` checks one at a time, then the rest with at most `jobs` in flight. When a `first`
 * check fails, the rest (later `first` checks too) would read what it failed to write, so they
 * are skipped, unless it says `blocks: false`. Results come back in registry order; `onDone`
 * fires as each finishes.
 */
export async function runChecks(
  checks: readonly CheckSpec[],
  options: { root: string; jobs: number; onDone?: (result: CheckResult) => void }
): Promise<CheckResult[]> {
  const results: CheckResult[] = []
  const finish = (result: CheckResult): void => {
    results.push(result)
    options.onDone?.(result)
  }
  const skip = (check: CheckSpec, blocker: string): void =>
    finish({
      id: check.id,
      skipped: true,
      code: 0,
      seconds: 0,
      output: `skipped: ${blocker} failed`
    })
  let blocker: string | undefined
  for (const check of checks.filter(c => c.first)) {
    if (blocker) {
      skip(check, blocker)
      continue
    }
    const result = await runCheck(check, options.root)
    finish(result)
    if (result.code !== 0 && check.blocks !== false) blocker = check.id
  }
  const queue = checks.filter(c => !c.first)
  if (blocker) {
    for (const check of queue) skip(check, blocker)
    queue.length = 0
  }
  const workers = Array.from({ length: Math.min(options.jobs, queue.length) }, async () => {
    for (let check = queue.shift(); check; check = queue.shift()) {
      finish(await runCheck(check, options.root))
    }
  })
  await Promise.all(workers)
  const order = new Map(checks.map((check, i) => [check.id, i]))
  return results.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
}

/** A failed check's report: the banner, the registry's fix, then the check's own output. */
export function formatFailure(result: CheckResult, fix: string): string {
  return [
    `━━━ ${result.id} failed (exit ${result.code}) ━━━`,
    `fix: ${fix}`,
    '',
    result.output || '(no output)'
  ].join('\n')
}

/** The pass/fail table every run ends with. */
export function formatTable(results: readonly CheckResult[]): string {
  const width = Math.max(5, ...results.map(r => r.id.length))
  const rows = results.map(r =>
    r.skipped
      ? `  – ${r.id.padEnd(width)}  skipped`
      : `  ${r.code === 0 ? '✓' : '✗'} ${r.id.padEnd(width)}  ${r.seconds.toFixed(1).padStart(5)}s`
  )
  const failed = results.filter(r => r.code !== 0).length
  const skipped = results.filter(r => r.skipped).length
  const summary =
    failed === 0 && skipped === 0
      ? `all ${results.length} passed`
      : `${failed} of ${results.length} FAILED${skipped > 0 ? `, ${skipped} skipped` : ''}`
  return [...rows, '', `  ${summary}`].join('\n')
}

/** Where `runGates` runs and prints. */
export interface RunGatesOptions {
  readonly root: string
  /** True in GitHub Actions: failures also print as annotations and groups. */
  readonly ci?: boolean
  readonly log?: (line: string) => void
  readonly error?: (line: string) => void
}

/**
 * A check's output in a collapsed Actions group. Workflow commands in it
 * (`::endgroup::`, `::error::`) are switched off for its length, so a tool's
 * own annotations cannot close the group or mark a passing check.
 */
function group(log: (line: string) => void, title: string, output: string): void {
  const token = `srdtown-gates-${Math.random().toString(36).slice(2)}`
  log(`::group::${title}`)
  log(`::stop-commands::${token}`)
  log(output)
  log(`::${token}::`)
  log('::endgroup::')
}

const indent = (text: string): string =>
  text
    .split('\n')
    .map(line => `    ${line}`)
    .join('\n')

/** Runs the checks `argv` selects and prints the report. Returns the exit code (2: usage). */
export async function runGates(
  argv: readonly string[],
  config: GatesConfig,
  options: RunGatesOptions
): Promise<number> {
  const log = options.log ?? ((line: string) => process.stdout.write(`${line}\n`))
  const error = options.error ?? ((line: string) => process.stderr.write(`${line}\n`))
  const ci = options.ci ?? process.env.GITHUB_ACTIONS === 'true'
  let run: RunOptions
  try {
    run = parseArgs(argv, config)
  } catch (caught) {
    if (!(caught instanceof UsageError)) throw caught
    error(`✗ ${caught.message}`)
    return 2
  }
  if (run.list) {
    const width = Math.max(0, ...config.checks.map(c => c.id.length))
    for (const c of config.checks) {
      log(`${c.id.padEnd(width)}  [${c.profiles.join(' ')}]  ${c.guards}`)
      log(`${' '.repeat(width)}  cmd: ${c.cmd.join(' ')}`)
      log(`${' '.repeat(width)}  fix: ${c.fix}`)
    }
    if (config.prepare)
      log(`(before any check) ${config.prepare.does}: ${config.prepare.cmd.join(' ')}`)
    return 0
  }
  const checks = selectChecks(config.checks, run)
  if (checks.length === 0) {
    error('✗ no checks selected')
    return 2
  }
  const label = run.ids.length > 0 ? run.ids.join(' ') : `profile ${run.profile}`
  const areas = run.areas === null ? '' : ` (areas: ${run.areas.join(', ') || 'none'})`
  log(`Running ${checks.length} check(s): ${label}${areas}`)
  if (config.prepare) {
    const { cmd, cwd, does } = config.prepare
    const prepared = await runCheck(
      { id: 'prepare', guards: does, fix: '', cmd, ...(cwd ? { cwd } : {}), profiles: [] },
      options.root
    )
    if (prepared.code !== 0) {
      if (ci) log(`::error title=prepare failed::${does}`)
      error(`✗ prepare failed (exit ${prepared.code}): ${does}`)
      if (prepared.output) error(indent(prepared.output))
      return 1
    }
    if (prepared.output && ci) group(log, 'prepare output', prepared.output)
    else if (prepared.output && run.verbose) log(`prepare:\n${indent(prepared.output)}`)
  }
  const results = await runChecks(checks, {
    root: options.root,
    jobs: run.jobs,
    onDone: result => {
      if (result.code !== 0 || result.skipped || !result.output) return
      if (ci) group(log, `${result.id} output`, result.output)
      else if (run.verbose) log(`${result.id}:\n${indent(result.output)}`)
    }
  })
  const fixOf = new Map(checks.map(c => [c.id, c.fix]))
  for (const result of results.filter(r => r.code !== 0)) {
    const fix = fixOf.get(result.id) ?? ''
    if (ci) log(`::error title=check ${result.id} failed::${fix}`)
    if (ci) log(`::group::${result.id} output`)
    log(`\n${formatFailure(result, fix)}`)
    if (ci) log('::endgroup::')
  }
  log(`\n${formatTable(results)}`)
  return results.every(r => r.code === 0) ? 0 : 1
}
