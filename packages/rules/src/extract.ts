import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, posix } from 'node:path'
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

/** One PDF to extract and where its layers go, all relative to the rules repo. */
export interface ExtractTarget {
  readonly pdf: string
  readonly text: string
  readonly raw?: string | undefined
  /** Skipped, not refused, when its PDF has not been pulled. */
  readonly optional?: boolean | undefined
}

/**
 * One entry of a rules repo's `manifest.json`; a path it lacks may be absent or `null`. When no
 * entry names a `raw` path, raw paths are derived (`manifestTargets`) and `raw: null` is ignored.
 */
export interface ManifestFile {
  readonly path: string
  readonly text?: string | null | undefined
  readonly raw?: string | null | undefined
  /** `false`: a superseded edition, extracted only when its PDF has been pulled. */
  readonly current?: boolean | undefined
}

/** The slice of a rules repo's `manifest.json` the extractor reads. */
export interface RulesManifest {
  readonly files: readonly ManifestFile[]
}

/** `a/extracted/b.txt` → `a/extracted/raw/b.txt`, at the first whole `extracted` segment. */
function rawPathOf(text: string): string | undefined {
  const match = text.match(/^((?:[^/]+\/)*?)extracted\/(.*)$/)
  return match ? `${match[1]}extracted/raw/${match[2]}` : undefined
}

/** Whether the manifest names any PDF's raw path (else raw paths are derived). */
function rawListed(files: readonly ManifestFile[]): boolean {
  return files.some(
    file =>
      file.path.toLowerCase().endsWith('.pdf') &&
      typeof file.text === 'string' &&
      typeof file.raw === 'string'
  )
}

/**
 * Where an on-disk PDF the manifest doesn't list yet would go: beside a listed
 * PDF in the same folder (`superseded/New.pdf` → that folder's `extracted/`),
 * its raw layer as `manifestTargets` decides. None when no listed PDF in its
 * folder has text (maps, sheets, a stray PDF in tooling).
 */
export function unlistedTarget(pdf: string, manifest: RulesManifest): ExtractTarget | undefined {
  const name = posix.basename(pdf).replace(/\.pdf$/i, '')
  const dir = posix.dirname(pdf)
  const siblings = manifest.files.filter(
    file => file.path.toLowerCase().endsWith('.pdf') && posix.dirname(file.path) === dir
  )
  const neighbour = siblings.find(file => typeof file.text === 'string')
  // Only a folder of listed books takes a new one: not maps, nor a stray PDF elsewhere.
  if (!neighbour) return undefined
  const listsRaw = rawListed(manifest.files)
  if (typeof neighbour.text === 'string') {
    const text = posix.join(posix.dirname(neighbour.text), `${name}.txt`)
    const raw = listsRaw
      ? typeof neighbour.raw === 'string'
        ? posix.join(posix.dirname(neighbour.raw), `${name}.txt`)
        : undefined
      : rawPathOf(text)
    return { pdf, text, raw }
  }
  return undefined
}

/**
 * The PDFs a rules repo's manifest says to extract: every entry that is a PDF
 * and names its `text`. Its raw layer goes where the entry's `raw` says; when
 * no entry names one, beside its text in that `extracted/` folder's `raw/`
 * (`extracted/srd/x.txt` → `extracted/raw/srd/x.txt`). Entries that are not
 * PDFs (a transcribed errata, a web page's text) are left alone.
 */
export function manifestTargets(manifest: RulesManifest): ExtractTarget[] {
  const listsRaw = rawListed(manifest.files)
  return manifest.files.flatMap(file => {
    if (!file.path.toLowerCase().endsWith('.pdf') || typeof file.text !== 'string') return []
    const raw = listsRaw ? (file.raw ?? undefined) : rawPathOf(file.text)
    return [
      {
        pdf: file.path,
        text: file.text,
        raw,
        ...(file.current === false ? { optional: true } : {})
      }
    ]
  })
}

/** A path inside the rules repo, normalized; refuses one that leaves it. */
function inside(rel: string, what: string): string {
  const normal = posix.normalize(rel)
  if (
    rel === '' ||
    isAbsolute(rel) ||
    normal === '.' ||
    normal === './' ||
    normal === '..' ||
    normal.startsWith('../')
  )
    throw new Error(`${what}: ${JSON.stringify(rel)} is not a path inside the rules repo`)
  return normal
}

/**
 * Extracts each target's layers under `rulesDir`, writing nothing else and
 * deleting nothing. Before anything is written: every layer path must be a
 * `.txt` inside the repo, no two layers (of any target, pulled or not) may
 * share a path or land on a `reserved` one (a file the manifest lists, such as
 * a transcribed errata), every PDF must be there (an `optional` one, a
 * superseded edition, is skipped when it is not; with `skipMissing`, any is,
 * as long as one is there) and every PDF must extract.
 * Returns the files written.
 */
export function extractTargets(
  rulesDir: string,
  targets: readonly ExtractTarget[],
  options: {
    log?: (line: string) => void
    reserved?: readonly string[]
    /** Skip, rather than refuse, any PDF that isn't there (as long as one is). */
    skipMissing?: boolean
  } = {}
): string[] {
  const log = options.log ?? (() => {})
  if (targets.length === 0) throw new Error(`Nothing to extract in ${rulesDir}/`)
  const layers = targets.flatMap(target =>
    (
      [
        ['flow', target.text],
        ['raw', target.raw]
      ] as const
    ).flatMap(([layer, rel]) => {
      if (rel === undefined) return []
      const what = `${target.pdf} (${layer})`
      const path = inside(rel, what)
      if (!path.endsWith('.txt')) throw new Error(`${what}: ${rel} is not a .txt path`)
      return [{ target, layer, rel: path, what }]
    })
  )
  const seen = new Map<string, string>(
    (options.reserved ?? []).map(rel => [
      inside(rel, 'a listed file').toLowerCase(),
      'a file the manifest lists'
    ])
  )
  // Case-folded: a case-insensitive disk (macOS) would write both to one file.
  for (const { rel, what } of layers) {
    const other = seen.get(rel.toLowerCase())
    if (other) throw new Error(`${what} and ${other} would both write ${rel}`)
    seen.set(rel.toLowerCase(), what)
  }
  const pulled = (target: ExtractTarget): boolean =>
    existsSync(join(rulesDir, inside(target.pdf, 'pdf')))
  const missing = targets.filter(target => !target.optional && !pulled(target))
  if (missing.length > 0 && !options.skipMissing)
    throw new Error(`${missing.map(target => target.pdf).join(', ')} missing: pull the PDFs first`)
  if (!targets.some(pulled))
    throw new Error(`No listed PDF is in ${rulesDir}/: pull the PDFs first`)
  for (const target of targets)
    if (!pulled(target)) log(`${target.pdf} is not there: skipped, its text left as it is`)
  const texts = layers
    .filter(({ target }) => pulled(target))
    .map(({ target, layer, rel, what }) => ({
      rel,
      what,
      text: extractPdf(join(rulesDir, target.pdf), layer)
    }))
  const written: string[] = []
  for (const { rel, what, text } of texts) {
    const dest = join(rulesDir, rel)
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, text)
    log(`${what} -> ${dest}`)
    written.push(dest)
  }
  return written
}

/** `text`/`raw` must be a non-empty string, `null` or absent. */
function pathField(value: unknown): boolean {
  return value === undefined || value === null || (typeof value === 'string' && value !== '')
}

/**
 * Extracts a rules repo. With `manifest`, by its `manifest.json`
 * (`manifestTargets`): only the files it lists are written, plus any PDF on
 * disk it doesn't list yet (`unlistedTarget`, logged), a listed PDF that isn't
 * there is skipped, and nothing is deleted, so a transcribed errata stays.
 * Without, every PDF in it (`extractAll`).
 */
export function extractRules(
  rulesDir: string,
  log: (line: string) => void = () => {},
  options: { manifest?: boolean } = {}
): string[] {
  const path = join(rulesDir, 'manifest.json')
  if (!options.manifest) {
    // extractAll deletes every text it didn't write, a manifest's transcripts too.
    if (existsSync(path))
      throw new Error(`${rulesDir} has a manifest.json: extract with --manifest`)
    return extractAll(rulesDir, log)
  }
  if (!existsSync(path)) throw new Error(`${path} is missing`)
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch (caught) {
    throw new Error(
      `${path} is not valid JSON: ${caught instanceof Error ? caught.message : caught}`
    )
  }
  const files =
    parsed !== null && typeof parsed === 'object' && 'files' in parsed ? parsed.files : undefined
  if (!Array.isArray(files)) throw new Error(`${path} has no "files" list`)
  const listed = files.map((file: unknown, i): ManifestFile => {
    const bad = (why: string): Error => new Error(`${path}: files[${i}] ${why}`)
    if (file === null || typeof file !== 'object') throw bad('is not an object')
    if (!('path' in file) || typeof file.path !== 'string' || file.path === '')
      throw bad('needs a "path"')
    if (!pathField('text' in file ? file.text : undefined))
      throw bad('"text" must be a path or null')
    if (!pathField('raw' in file ? file.raw : undefined)) throw bad('"raw" must be a path or null')
    if ('current' in file && file.current !== undefined && typeof file.current !== 'boolean')
      throw bad('"current" must be true or false')
    return file as ManifestFile
  })
  const listedPdfs = new Set(listed.map(file => posix.normalize(file.path)))
  const onDisk = listFiles(rulesDir, name => name.toLowerCase().endsWith('.pdf'), [
    'extracted',
    'node_modules',
    '.git'
  ]).filter(pdf => !listedPdfs.has(pdf))
  const unlisted: ExtractTarget[] = []
  for (const pdf of onDisk) {
    const target = unlistedTarget(pdf, { files: listed })
    // Never over a text that is already there and isn't this PDF's (a web page's).
    if (target && existsSync(join(rulesDir, target.text)))
      log(`${pdf} is not in the manifest, and ${target.text} already holds other text: skipped`)
    else if (target) unlisted.push(target)
    else log(`${pdf} is not in the manifest, and no listed book shares its folder: skipped`)
  }
  // A listed PDF gone from its place while one of that name sits elsewhere was moved
  // (a superseded edition): its old text is still searched as current.
  for (const target of manifestTargets({ files: listed })) {
    if (target.optional || existsSync(join(rulesDir, target.pdf))) continue
    const moved = onDisk.find(pdf => posix.basename(pdf) === posix.basename(target.pdf))
    if (moved)
      log(
        `${target.pdf} moved to ${moved}: delete its old text (${[target.text, target.raw].filter(rel => rel !== undefined).join(', ')}) and update the manifest`
      )
  }
  const targets = [...manifestTargets({ files: listed }), ...unlisted]
  const strings = (file: ManifestFile): string[] =>
    [file.path, file.text, file.raw].filter((rel): rel is string => typeof rel === 'string')
  const reserved = listed.filter(file => !file.path.toLowerCase().endsWith('.pdf')).flatMap(strings)
  const written = extractTargets(rulesDir, targets, {
    log,
    reserved: [...reserved, 'manifest.json'],
    skipMissing: true
  })
  for (const target of unlisted)
    log(`${target.pdf} is not in the manifest: extracted to ${target.text}; update the manifest`)
  const known = new Set(
    [
      ...listed.flatMap(strings),
      ...targets.flatMap(target => [target.text, target.raw ?? []].flat())
    ].map(rel => posix.normalize(rel))
  )
  // Nothing is deleted, but a text the manifest doesn't account for is searched too: name it.
  const roots = new Set(
    targets.flatMap(
      target => posix.normalize(target.text).match(/^((?:[^/]+\/)*?extracted)\//)?.[1] ?? []
    )
  )
  for (const root of roots) {
    if (!existsSync(join(rulesDir, root))) continue
    for (const file of listFiles(join(rulesDir, root), name => name.endsWith('.txt')))
      if (!known.has(posix.normalize(`${root}/${file}`)))
        log(`${root}/${file} is not in the manifest (kept; it is searched too)`)
  }
  return written
}
