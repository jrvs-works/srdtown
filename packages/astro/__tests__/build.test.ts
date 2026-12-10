import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'astro'
import srdtown, { BuildRefusal, type SrdTownOptions } from '../src'
import { game } from './game'

// No telemetry from a test build.
process.env.ASTRO_TELEMETRY_DISABLED = '1'

const ROOT = fileURLToPath(new URL('./fixture/', import.meta.url))
const outs: string[] = []
afterAll(() => Promise.all(outs.map(dir => rm(dir, { recursive: true, force: true }))))

const files = (): [string, string][] => [
  ['/api/v1/index.json', '{"collections":["spells"]}\n'],
  ['/api/v1/spells/lantern-light.json', '{"slug":"lantern-light"}\n']
]

/** Builds the invented fixture site with the integration; returns its output folder. */
async function buildSite(options: Partial<SrdTownOptions<string>> = {}): Promise<string> {
  const outDir = await mkdtemp(join(tmpdir(), 'srdtown-astro-build-'))
  outs.push(outDir)
  await build({
    root: ROOT,
    outDir,
    logLevel: 'silent',
    output: 'static',
    trailingSlash: 'always',
    build: { format: 'directory' },
    integrations: [
      srdtown({
        game,
        info: { api: { version: 1, path: '/api/v1' } },
        llms: { title: 'Lantern Hollow', summary: 'An invented game.', sections: [] },
        files,
        previews: {
          list: () => [['/og/site.png', 'site']],
          render: (preview: string) => new TextEncoder().encode(`png:${preview}`)
        },
        redirects: { '/old-spells/': '/spells/lantern-light/' },
        sitemap: { exclude: ['/spells/*'] },
        ...options
      })
    ]
  })
  return outDir
}

const read = (dir: string, path: string): Promise<string> => readFile(join(dir, path), 'utf8')

describe('an Astro build with srdtown()', () => {
  test('writes info, llms.txt, the site files, previews, the sitemap and the redirect', async () => {
    const out = await buildSite()
    const info = JSON.parse(await read(out, 'api/info.json'))
    expect(info).toMatchObject({
      site: 'https://lantern.example',
      name: 'Lantern Hollow',
      game: { id: 'lantern-hollow', name: 'Lantern Hollow' },
      api: { version: 1, path: '/api/v1' },
      editions: ['1.0'],
      status: 'ok'
    })
    expect(await read(out, 'llms.txt')).toStartWith('# Lantern Hollow\n')
    expect(await read(out, 'api/v1/spells/lantern-light.json')).toBe('{"slug":"lantern-light"}\n')
    expect(await read(out, 'og/site.png')).toBe('png:site')
    expect(await read(out, 'old-spells/index.html')).toContain('/spells/lantern-light/')

    const home = await read(out, 'index.html')
    expect(home).toContain('<link rel="canonical" href="https://lantern.example/">')
    expect(home).toContain(
      '<meta property="og:image" content="https://lantern.example/og/site.png">'
    )

    const sitemaps = (await readdir(out)).filter(name => name.startsWith('sitemap'))
    expect(sitemaps.sort()).toEqual(['sitemap-0.xml', 'sitemap-index.xml'])
    const listed = await read(out, 'sitemap-0.xml')
    expect(listed).toContain('<loc>https://lantern.example/</loc>')
    expect(listed).not.toContain('/spells/')
    expect(listed).not.toContain('/404')
    expect(listed).not.toContain('/old-spells/')
  }, 60_000)

  test('refuses a dead link', async () => {
    const error = await buildSite({ files: () => files().slice(0, 1) }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(BuildRefusal)
    expect((error as BuildRefusal).problems).toEqual([
      'dead link: /spells/lantern-light/ → /api/v1/spells/lantern-light.json'
    ])
  }, 60_000)

  test('refuses a file that would replace a page', async () => {
    const error = await buildSite({ files: () => [...files(), ['/404.html', 'x']] }).catch(
      (e: unknown) => e
    )
    expect((error as BuildRefusal).problems).toEqual([
      '"/404.html" is already in the build (a page or a public/ file)'
    ])
  }, 60_000)

  test('a home page from public/ counts as the home page', async () => {
    const outDir = await mkdtemp(join(tmpdir(), 'srdtown-astro-build-'))
    outs.push(outDir)
    await build({
      root: fileURLToPath(new URL('./fixture-public/', import.meta.url)),
      outDir,
      logLevel: 'silent',
      integrations: [srdtown({ game, sitemap: false })]
    })
    expect(await read(outDir, 'api/info.json')).toContain('"lantern-hollow"')
  }, 60_000)

  test('refuses a redirect chain before the build starts', async () => {
    const error = await buildSite({
      redirects: { '/a/': '/b/', '/b/': '/spells/lantern-light/' }
    }).catch((e: unknown) => e)
    expect((error as BuildRefusal).problems).toEqual([
      'redirect chain: /a/ → /b/ → /spells/lantern-light/'
    ])
  }, 60_000)
})
