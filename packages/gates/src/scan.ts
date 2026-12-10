import { existsSync, readdirSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/** Directory names no walk enters. */
export const DEFAULT_SKIP: ReadonlySet<string> = new Set(['node_modules'])

/**
 * Every file under `dir` that `keep` accepts, as sorted absolute paths, never entering a directory
 * `skip` names (a set of names, or a test of one). Only `node_modules` is skipped by default.
 * Symbolic links are not followed. A missing `dir` yields `[]`: a scan floor is what turns "found
 * nothing" into a failure.
 */
export function walk(
  dir: string,
  keep: (path: string) => boolean,
  skip: ReadonlySet<string> | ((name: string) => boolean) = DEFAULT_SKIP
): string[] {
  const skipped = typeof skip === 'function' ? skip : (name: string) => skip.has(name)
  const out: string[] = []
  const visit = (at: string): void => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      const full = join(at, entry.name)
      if (entry.isDirectory()) {
        if (!skipped(entry.name)) visit(full)
      } else if (entry.isFile() && keep(full)) out.push(full)
    }
  }
  if (existsSync(dir)) visit(dir)
  return out.sort()
}

const SKIP_SEGMENTS = new Set(['node_modules', 'dist', 'generated'])

/**
 * Every file under `dirs` (relative to `root`) whose name ends in one of `extensions` (`ts`, `.ts`,
 * or a whole suffix such as `package.json`), as sorted
 * root-relative paths with `/` separators. Never enters `node_modules`, `dist`, machine-written
 * `generated/` trees (only the generator can be fixed) or dot-directories (`.git`); dot-files count.
 */
export function listFiles(
  root: string,
  dirs: readonly string[],
  extensions: readonly string[]
): string[] {
  // `ts` and `.ts` both mean the extension; a name with a dot in it (`package.json`) is a suffix.
  const ends = extensions.map(ext => (ext.includes('.') ? ext : `.${ext}`))
  const out = new Set<string>()
  for (const dir of dirs) {
    const base = join(root, dir)
    const files = walk(
      base,
      path => ends.some(end => path.endsWith(end)),
      name => SKIP_SEGMENTS.has(name) || name.startsWith('.')
    )
    for (const file of files) out.add(relative(root, file).split(sep).join('/'))
  }
  return [...out].sort()
}

/**
 * A gate that scans a tree must prove it scanned one: renaming a scanned directory would otherwise
 * leave the gate green forever, having checked nothing.
 *
 * The floor is a catastrophe detector, not a coverage target. Set it well below today's count
 * (about two thirds) so growth and refactors never trip it; only a renamed or moved directory or a
 * bad pattern does. Don't ratchet it up as the repo grows.
 *
 * Returns the failure message, or undefined when `scanned` reaches `floor`.
 */
export function scanFloorProblem(
  label: string,
  scanned: number,
  floor: number
): string | undefined {
  if (scanned >= floor) return undefined
  return [
    `✗ ${label}: scanned ${scanned} files, expected at least ${floor}.`,
    '  This gate did not look at the tree it was written for, so "no violations" would mean',
    '  nothing. Almost always a scanned directory was renamed, moved or deleted: check the',
    "  gate's directory list against the tree. If the drop is real, lower the floor in the",
    '  same commit and say why.'
  ].join('\n')
}

/** Thrown by `assertScanFloor`. */
export class ScanFloorError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ScanFloorError'
  }
}

/** Throws `ScanFloorError` when a scan saw fewer files than its floor. */
export function assertScanFloor(label: string, scanned: number, floor: number): void {
  const problem = scanFloorProblem(label, scanned, floor)
  if (problem) throw new ScanFloorError(problem)
}
