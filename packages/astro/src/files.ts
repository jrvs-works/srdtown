/**
 * The files the integration adds to a site beside Astro's pages: `/api/info.json`,
 * `/llms.txt`, the dataset API files and the link preview images. The build
 * writes them into the client output; the dev server answers them on request,
 * so a link to one works in both.
 */

import { mkdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

/** A file body: text, or bytes for an image. */
export type FileBody = string | Uint8Array

/** One file a site adds: its served path (`/api/v1/index.json`) and its body. */
export type SiteFile = readonly [path: string, body: FileBody]

/** Where a site's files come from: a list, or a function that makes one, sync or async. */
export type FileSource =
  | Iterable<SiteFile>
  | AsyncIterable<SiteFile>
  | (() => Iterable<SiteFile> | AsyncIterable<SiteFile> | Promise<Iterable<SiteFile>>)

/** Link preview images: what each path shows, and how to draw one. */
export interface Previews<P> {
  /** Every preview: its served path (`/og/spells/fireball.png`) and what it shows. */
  list(): Iterable<readonly [path: string, preview: P]>
  /** Draws one preview as image bytes (Satori and resvg, say). */
  render(preview: P): Promise<Uint8Array> | Uint8Array
  /** How many are drawn at once in a build. Default 8. */
  concurrency?: number
}

/** Why a served path cannot be written, or `null` when it can. */
export function pathProblem(path: string): string | null {
  if (!path.startsWith('/')) return `"${path}" does not start with /`
  if (path.endsWith('/')) return `"${path}" names a folder, not a file`
  if (/[?#\\%]/.test(path))
    return `"${path}" has a query, a fragment, a backslash or a % escape (write the character itself)`
  if (path.split('/').some(segment => segment === '..' || segment === '.'))
    return `"${path}" climbs out with . or ..`
  if (path.includes('//')) return `"${path}" has an empty segment`
  return null
}

/** Every file of a source, in order. */
export async function collectFiles(source: FileSource): Promise<SiteFile[]> {
  const made = typeof source === 'function' ? await source() : source
  const files: SiteFile[] = []
  for await (const file of made) files.push(file)
  return files
}

/**
 * A source that can be read again: a generator object is read once and its
 * files kept, so a dev server that remakes them doesn't find it spent.
 */
export function reusable(source: FileSource | undefined): FileSource | undefined {
  if (source === undefined || typeof source === 'function') return source
  let read: Promise<SiteFile[]> | undefined
  return () => {
    // A failed read is not kept: the next call reads again.
    read ??= collectFiles(source).catch((error: unknown) => {
      read = undefined
      throw error
    })
    return read
  }
}

const TYPES: Readonly<Record<string, string>> = {
  json: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  ico: 'image/x-icon',
  webmanifest: 'application/manifest+json',
  mjs: 'text/javascript; charset=utf-8',
  map: 'application/json; charset=utf-8',
  gif: 'image/gif',
  woff: 'font/woff',
  woff2: 'font/woff2',
  pdf: 'application/pdf',
  zip: 'application/zip'
}

/** The content type a file is served with in dev, by its extension. */
export function contentType(path: string): string {
  const ext = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? ''
  return TYPES[ext] ?? 'application/octet-stream'
}

/** Where a served path lands under the build's client directory. */
export function fileIn(dir: string, path: string): string {
  return join(dir, ...path.slice(1).split('/'))
}

async function isFile(file: string): Promise<boolean> {
  try {
    return (await stat(file)).isFile()
  } catch {
    return false
  }
}

async function exists(file: string): Promise<boolean> {
  try {
    await stat(file)
    return true
  } catch {
    return false
  }
}

/**
 * Checks every path before anything is written: each is a file path, none is
 * listed twice, and none is a file Astro already built (a page or a file in
 * `public/`), which writing would silently replace, unless it is in
 * `replaceable` (a file another integration writes, which the site's replaces).
 */
export async function filePathProblems(
  dir: string,
  paths: Iterable<string>,
  replaceable: ReadonlySet<string> = new Set()
): Promise<string[]> {
  const problems: string[] = []
  const seen = new Set<string>()
  const cases = new Map<string, string>()
  for (const path of paths) {
    const problem = pathProblem(path)
    if (problem) {
      problems.push(problem)
      continue
    }
    const folded = path.toLowerCase()
    if (seen.has(path)) problems.push(`"${path}" is listed twice`)
    else if (cases.has(folded))
      problems.push(
        `"${path}" and "${cases.get(folded)}" differ only in case: one would overwrite the other on macOS and Windows`
      )
    else if (!replaceable.has(path) && (await exists(fileIn(dir, path))))
      problems.push(`"${path}" is already in the build (a page or a public/ file)`)
    seen.add(path)
    if (!cases.has(folded)) cases.set(folded, path)
  }
  // A path that is another's folder, or a file already built, cannot be both a file and a folder.
  for (const path of seen) {
    const parts = path.split('/')
    for (let i = 2; i < parts.length; i++) {
      const folder = parts.slice(0, i).join('/')
      if (seen.has(folder)) problems.push(`"${folder}" is a file and the folder of "${path}"`)
      else if (await isFile(fileIn(dir, folder)))
        problems.push(`"${folder}" is a file in the build and the folder of "${path}"`)
    }
  }
  return problems
}

/** Writes files under `dir`, creating their folders. */
export async function writeFiles(dir: string, files: Iterable<SiteFile>): Promise<number> {
  let count = 0
  for (const [path, body] of files) {
    const file = fileIn(dir, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, body)
    count++
  }
  return count
}

/** Draws every preview into `dir`, a few at a time. */
export async function writePreviews<P>(
  dir: string,
  previews: Previews<P>,
  list: readonly (readonly [string, P])[]
): Promise<number> {
  const folders = new Set(list.map(([path]) => dirname(fileIn(dir, path))))
  for (const folder of folders) await mkdir(folder, { recursive: true })
  let next = 0
  // After one fails, the other lanes stop taking new previews.
  let failed = false
  const work = async (): Promise<void> => {
    for (let i = next++; i < list.length && !failed; i = next++) {
      const [path, preview] = list[i] as readonly [string, P]
      try {
        await writeFile(fileIn(dir, path), await previews.render(preview))
      } catch (error) {
        failed = true
        throw error
      }
    }
  }
  const asked = previews.concurrency ?? 8
  const lanes = Math.max(1, Math.min(Number.isFinite(asked) ? Math.floor(asked) : 8, list.length))
  await Promise.all(Array.from({ length: lanes }, work))
  return list.length
}
