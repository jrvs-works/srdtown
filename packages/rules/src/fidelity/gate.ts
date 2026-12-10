import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import type { LockItem, LockOptions, RatchetCounts } from './lock'
import {
  compareWithLock,
  pruneLock,
  RATCHETED,
  ratchetProblems,
  readLockFile,
  VERDICTS,
  writeLockFile
} from './lock'

/** What `runLockGate` checks, and where it reads and prints. */
export interface LockGateOptions extends LockOptions {
  /** Every string (and stat block) the lock must cover. */
  readonly items: readonly LockItem[]
  readonly lockPath: string
  /** The ratchet's counts file. */
  readonly baselinePath: string
  /** The command that re-verifies against the books, named in failures. */
  readonly fix: string
  readonly log?: (line: string) => void
  readonly error?: (line: string) => void
}

/** The baseline's counts: empty when there is no file yet, a message when it is unreadable. */
function readCounts(path: string): Partial<RatchetCounts> | string {
  if (!existsSync(path)) return {}
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'))
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return 'not a JSON object'
    }
    const counts = parsed as Record<string, unknown>
    const bad = RATCHETED.filter(
      v => counts[v] !== undefined && !(Number.isInteger(counts[v]) && (counts[v] as number) >= 0)
    )
    if (bad.length > 0) return `${bad.join(', ')} not a whole number`
    return counts as Partial<RatchetCounts>
  } catch (cause) {
    return cause instanceof Error ? cause.message : String(cause)
  }
}

/**
 * The CI half of the fidelity check, which needs no book. It fails when a string has no lock
 * entry or its entry was for other text (not checked against the book), when an entry names a
 * string that is gone, when an entry does not parse, or when a drift count is off its baseline.
 *
 * `--prune` drops stale entries. `--update-baseline` writes the counts; a rise needs
 * `--allow-increase` too. Returns the exit code.
 */
export function runLockGate(argv: readonly string[], options: LockGateOptions): number {
  // biome-ignore lint/suspicious/noConsole: a gate prints its report
  const log = options.log ?? console.log
  const error = options.error ?? console.error
  const file = readLockFile(options.lockPath)
  if (!file) {
    error(`✗ ${options.lockPath} is missing or not JSON. Run \`${options.fix}\`.`)
    return 1
  }
  if (argv.includes('--prune')) {
    const shape = compareWithLock([], file, options).malformed.filter(m => !(m.key in file.entries))
    if (shape.length > 0) {
      error(`✗ ${options.lockPath}: ${shape.map(m => `${m.key} ${m.problem}`).join('; ')}`)
      return 1
    }
    const pruned = pruneLock(file, options.items)
    const dropped = Object.keys(file.entries).length - Object.keys(pruned.entries).length
    writeLockFile(options.lockPath, pruned, options)
    log(`Dropped ${dropped} stale entr${dropped === 1 ? 'y' : 'ies'}.`)
    return 0
  }
  const diff = compareWithLock(options.items, file, options)
  // Only entries that still hold: a live string whose text is the one verified.
  const unverified = new Set(diff.unverified.map(u => u.item.key))
  const live = new Set(options.items.map(item => item.key))
  const holding = [...diff.entries].filter(([key]) => live.has(key) && !unverified.has(key))
  const countOf = (verdict: string): number =>
    holding.filter(([, entry]) => entry.verdict === verdict).length
  log(
    `${options.items.length} strings; lock: ${VERDICTS.map(v => `${countOf(v)} ${v}`).join(', ')}`
  )
  const counts = Object.fromEntries(RATCHETED.map(v => [v, countOf(v)])) as RatchetCounts
  const baseline = readCounts(options.baselinePath)
  if (typeof baseline === 'string') {
    error(`✗ the baseline ${options.baselinePath} is corrupt (${baseline}): restore it from git`)
    return 1
  }
  if (argv.includes('--update-baseline')) {
    if (diff.unverified.length + diff.malformed.length + diff.stale.length > 0) {
      error('✗ the lock is not current: fix what the gate reports before updating the baseline')
      return 1
    }
    const raised = RATCHETED.filter(v => counts[v] > (baseline[v] ?? 0))
    if (raised.length > 0 && !argv.includes('--allow-increase')) {
      error(`✗ refusing to raise ${raised.join(', ')}: pass --allow-increase and say why in the PR`)
      return 1
    }
    writeFileSync(options.baselinePath, `${JSON.stringify(counts, null, 2)}\n`)
    log(`✓ baseline written: ${options.baselinePath}`)
    return 0
  }
  const problems: string[] = []
  if (diff.malformed.length > 0) {
    problems.push(
      `✗ ${diff.malformed.length} malformed lock entr${diff.malformed.length === 1 ? 'y' : 'ies'}:`,
      ...diff.malformed.slice(0, 20).map(m => `  ${m.key}: ${m.problem}`)
    )
  }
  if (diff.unverified.length > 0) {
    problems.push(
      `✗ ${diff.unverified.length} string(s) not checked against the book:`,
      ...diff.unverified
        .slice(0, 20)
        .map(({ item, was }) => `  ${item.key} ${was ? '(edited)' : '(new)'}`),
      ...(diff.unverified.length > 20 ? [`  … and ${diff.unverified.length - 20} more`] : []),
      `  Run \`${options.fix}\` where the rules extract is, and commit the lock.`
    )
  }
  if (diff.stale.length > 0) {
    problems.push(
      `✗ ${diff.stale.length} lock entr${diff.stale.length === 1 ? 'y' : 'ies'} for strings that no longer exist:`,
      ...diff.stale.slice(0, 20).map(key => `  ${key}`),
      '  Run this gate with --prune (no book needed).'
    )
  }
  const ratchet = ratchetProblems(baseline, counts)
  if (ratchet.length > 0) {
    problems.push(
      `✗ drift verdicts off their baseline (${options.baselinePath}): lower it with --update-baseline, or raise it with --update-baseline --allow-increase and say why in the PR:`,
      ...ratchet.map(line => `  ${line}`)
    )
  }
  if (problems.length > 0) {
    for (const line of problems) error(line)
    return 1
  }
  log('✓ every string has a fidelity verdict, drift at baseline')
  return 0
}
