import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { botOnly, noRulesText } from './hygiene'
import type { GatesConfig } from './registry'
import { GatesConfigError, gatesConfigProblems, runGates } from './registry'
import { runRuleSets } from './rules'

/** Config files `srdtown-gates` looks for. Under Node the `.ts` one is tried last. */
export const CONFIG_FILES: readonly string[] = [
  'gates.config.ts',
  'gates.config.mjs',
  'gates.config.js'
]

const isBun = (): boolean => typeof process.versions.bun === 'string'

/** The config files in the order this runtime prefers them. */
export function configOrder(bun: boolean = isBun()): readonly string[] {
  return bun ? CONFIG_FILES : [...CONFIG_FILES.slice(1), CONFIG_FILES[0] ?? 'gates.config.ts']
}

const USAGE = `Usage:
  srdtown-gates [ids…] [--profile=<p> | --fast] [--areas=a,b] [--skip=a,b] [--jobs=N] [--list] [--verbose] [--config=<file>]
  srdtown-gates hygiene [--only=no-rules-text,bot-only]`

/** Where `main` reads and prints. */
export interface CliOptions {
  readonly cwd?: string
  readonly log?: (line: string) => void
  readonly error?: (line: string) => void
}

/** The CLI. Returns the exit code. */
export async function main(argv: readonly string[], options: CliOptions = {}): Promise<number> {
  const cwd = options.cwd ?? process.cwd()
  const error = options.error ?? ((line: string) => process.stderr.write(`${line}\n`))
  const io = { ...(options.log ? { log: options.log } : {}), error }
  if (argv.includes('--help') || argv.includes('-h')) {
    ;(options.log ?? ((line: string) => process.stdout.write(`${line}\n`)))(USAGE)
    return 0
  }
  if (argv[0] === 'hygiene') {
    // The CLI's sets take no exemptions; a site that needs one builds the set in its own script.
    return runRuleSets([noRulesText(), botOnly()], argv.slice(1), { root: cwd, ...io })
  }
  const flag = argv.find(arg => arg.startsWith('--config='))
  const rest = argv.filter(arg => arg !== flag)
  const path = flag
    ? resolve(cwd, flag.slice('--config='.length))
    : configOrder()
        .map(file => resolve(cwd, file))
        .find(file => existsSync(file))
  if (!path || !existsSync(path)) {
    error(
      `✗ no gates config: add ${CONFIG_FILES[0]} (export default defineGates({…})) or pass --config=`
    )
    error(USAGE)
    return 2
  }
  let loaded: { default?: GatesConfig }
  try {
    loaded = (await import(pathToFileURL(path).href)) as { default?: GatesConfig }
  } catch (caught) {
    if (caught instanceof GatesConfigError) {
      for (const problem of caught.problems) error(`✗ ${path}: ${problem}`)
      return 2
    }
    error(`✗ could not load ${path}: ${caught instanceof Error ? caught.message : String(caught)}`)
    if (path.endsWith('.ts') && !isBun()) {
      error('  This Node cannot read a .ts config: run under Bun, or name it gates.config.mjs.')
    }
    return 2
  }
  const config = loaded.default
  if (!config || !Array.isArray(config.checks) || !Array.isArray(config.profiles)) {
    error(`✗ ${path} has no default export from defineGates({ checks, profiles })`)
    return 2
  }
  const problems = gatesConfigProblems(config)
  if (problems.length > 0) {
    for (const problem of problems) error(`✗ ${path}: ${problem}`)
    return 2
  }
  return runGates(rest, config, { root: dirname(path), ...io })
}
