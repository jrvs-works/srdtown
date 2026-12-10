// The packages, read from the workspace at build time, so the site lists what
// the repo publishes and never a hand-kept copy. A package page shows its README.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Astro bundles this module, so its import.meta.url moves. astro.config.mjs,
// which is not bundled, sets SRD_TOWN_ROOT to apps/site wherever Astro starts.
const PACKAGES = resolve(process.env.SRD_TOWN_ROOT ?? process.cwd(), '../../packages')
const REPO = 'https://github.com/jrvs-works/srdtown'

export interface KitPackage {
  /** The folder and the page slug: `ui` for @srdtown/ui. */
  readonly slug: string
  readonly name: string
  readonly version: string
  readonly description: string
  /** Import paths, `@srdtown/ui/entity-card` style, without wrappers and assets. */
  readonly entries: readonly string[]
  readonly readme: string
  readonly source: string
}

interface Manifest {
  readonly name: string
  readonly version: string
  readonly description?: string
  readonly private?: boolean
  readonly exports?: Record<string, unknown>
}

const WRAPPER = /^\.\/(?:react|vue|astro)\/|\.css$|^\.\/package\.json$|^\.\/svelte$|^\.\/ssr$/

function load(slug: string): KitPackage | undefined {
  const dir = join(PACKAGES, slug)
  if (!existsSync(join(dir, 'package.json'))) return undefined
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as Manifest
  if (manifest.private) return undefined
  const entries = Object.keys(manifest.exports ?? { '.': '' })
    .filter(key => !WRAPPER.test(key))
    .map(key => (key === '.' ? manifest.name : `${manifest.name}/${key.slice(2)}`))
  return {
    slug,
    name: manifest.name,
    version: manifest.version,
    description: manifest.description ?? '',
    entries,
    readme: existsSync(join(dir, 'README.md')) ? readFileSync(join(dir, 'README.md'), 'utf8') : '',
    source: `${REPO}/tree/main/packages/${slug}`
  }
}

/** Every public package, @srdtown/core first, then by name. */
export const packages: readonly KitPackage[] = readdirSync(PACKAGES, { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => load(entry.name))
  .filter((pkg): pkg is KitPackage => pkg !== undefined)
  .sort((a, b) => (a.slug === 'core' ? -1 : b.slug === 'core' ? 1 : a.slug.localeCompare(b.slug)))

export const repo: string = REPO
