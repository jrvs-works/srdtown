import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { withPageMarkers } from './pages'

/**
 * `flow`: poppler's reading order. `raw`: content-stream order (`pdftotext -raw`), which follows
 * each text frame as it was set, so a two-column paragraph comes out whole where the reading
 * order interleaves its columns, sidebars and stat lines.
 */
export type Layer = 'flow' | 'raw'

/** The subdirectory of `extracted/` each layer is written to; `flow` sits at its top. */
export const LAYER_DIR: Readonly<Record<Layer, string>> = { flow: '.', raw: 'raw' }

/** Where `findExtractDir` looks. */
export interface FindExtractOptions {
  /** The site's checkout. */
  readonly repoRoot: string
  /** The private rules repo's directory name, looked for beside the checkout: "example-rules". */
  readonly rulesRepo?: string
  /** Read for `RULES_EXTRACT_DIR`; defaults to `process.env`. */
  readonly env?: Readonly<Record<string, string | undefined>>
}

function git(cwd: string, args: readonly string[]): string | undefined {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' })
  return result.status === 0 && result.stdout.trim() ? result.stdout.trim() : undefined
}

/**
 * The rules extract: `$RULES_EXTRACT_DIR` when set, as given even if it does not exist (so a
 * mistyped path is reported, not passed over). Otherwise the first found of the checkout's
 * `rules/extracted`; the main checkout's (a worktree has no gitignored files); a sibling
 * `rulesRepo`'s `extracted/` (a cloud session that attached the private repo). Where git runs,
 * `repoRoot` may be any folder inside the checkout; without git it must be the checkout's root.
 * Undefined when none exists.
 */
export function findExtractDir(options: FindExtractOptions): string | undefined {
  const env = options.env ?? process.env
  if (env.RULES_EXTRACT_DIR) return env.RULES_EXTRACT_DIR
  const top = git(options.repoRoot, ['rev-parse', '--show-toplevel']) ?? options.repoRoot
  const candidates = [join(top, 'rules', 'extracted')]
  const common = git(top, ['rev-parse', '--path-format=absolute', '--git-common-dir'])
  if (common) candidates.push(join(dirname(common), 'rules', 'extracted'))
  if (options.rulesRepo) candidates.push(join(dirname(top), options.rulesRepo, 'extracted'))
  return candidates.find((dir): dir is string => !!dir && existsSync(dir))
}

/** One PDF's text in `layer`, page-marked. Needs `pdftotext` (poppler) on PATH. */
export function extractPdf(pdf: string, layer: Layer = 'flow'): string {
  // No -layout: poppler's reading-order heuristic keeps two-column prose more coherent than
  // fixed-position layout mode. A form feed ends each page.
  const result = spawnSync(
    'pdftotext',
    ['-enc', 'UTF-8', ...(layer === 'raw' ? ['-raw'] : []), pdf, '-'],
    { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }
  )
  if (result.error) {
    const missing = (result.error as NodeJS.ErrnoException).code === 'ENOENT'
    throw new Error(
      `pdftotext could not run${missing ? ' (install poppler)' : ''}: ${result.error}`
    )
  }
  if (result.status !== 0) {
    throw new Error(`pdftotext failed for ${pdf} (exit ${result.status}): ${result.stderr}`)
  }
  return withPageMarkers(result.stdout)
}

/**
 * Every file under `dir` whose name `keep` accepts, as paths relative to `dir` with `/`
 * separators, sorted. Top-level folders named in `skip` are not entered.
 */
export function listFiles(
  dir: string,
  keep: (name: string) => boolean,
  skip: readonly string[] = []
): string[] {
  const found: string[] = []
  const walk = (rel: string): void => {
    for (const entry of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const path = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        if (rel !== '' || !skip.includes(entry.name)) walk(path)
      } else if (keep(entry.name)) found.push(path)
    }
  }
  walk('')
  return found.sort()
}

/**
 * Extracts every PDF under `rulesDir` to `rulesDir/extracted/<path>.txt` and
 * `rulesDir/extracted/raw/<path>.txt`, keeping each PDF's subfolder, then deletes any other
 * `.txt` under `extracted/`: the extract is generated, and a stale one would be searched beside
 * the new. Returns the files written. A top-level `raw/` folder of PDFs is refused, since its
 * text would land on the raw layer's path.
 */
export function extractAll(rulesDir: string, log: (line: string) => void = () => {}): string[] {
  const pdfs = listFiles(rulesDir, name => name.toLowerCase().endsWith('.pdf'), ['extracted'])
  if (pdfs.length === 0) throw new Error(`No PDFs found in ${rulesDir}/`)
  const clash = pdfs.find(pdf => pdf.startsWith(`${LAYER_DIR.raw}/`))
  if (clash) throw new Error(`${clash}: a top-level raw/ folder clashes with the raw layer`)
  const written: string[] = []
  for (const pdf of pdfs) {
    for (const layer of ['flow', 'raw'] as const) {
      const dest = join(
        rulesDir,
        'extracted',
        LAYER_DIR[layer],
        `${pdf.replace(/\.pdf$/i, '')}.txt`
      )
      mkdirSync(dirname(dest), { recursive: true })
      writeFileSync(dest, extractPdf(join(rulesDir, pdf), layer))
      log(`${pdf} (${layer}) -> ${dest}`)
      written.push(dest)
    }
  }
  const out = join(rulesDir, 'extracted')
  for (const file of listFiles(out, name => name.endsWith('.txt'))) {
    const path = join(out, file)
    if (written.includes(path)) continue
    rmSync(path)
    log(`removed stale ${path}`)
  }
  return written
}
