#!/usr/bin/env bun
/**
 * Publishes every public package under packages/ whose version npm does not have yet.
 *
 *   bun scripts/publish.ts            # publish (CI only: npm Trusted Publishing, no token)
 *   bun scripts/publish.ts --dry-run  # pack and check each tarball, publish nothing
 *
 * `bun pm pack` resolves `workspace:` ranges; the tarball is refused if one survives. In CI,
 * npm authenticates by OIDC (the job needs `id-token: write`) and `--provenance` attests the
 * build. Each publish is reported to changesets/action through CHANGESETS_OUTPUT so it tags
 * and releases it. Never run `npm publish` or `bun publish` in a package directory.
 */
import { $ } from 'bun'
import { appendFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..')
const dryRun = process.argv.includes('--dry-run')

interface Pkg {
  readonly name: string
  readonly version: string
  readonly private?: boolean
  readonly dependencies?: Readonly<Record<string, string>>
}

async function readPackages(): Promise<{ pkg: Pkg; dir: string }[]> {
  const found: { pkg: Pkg; dir: string }[] = []
  for (const entry of readdirSync(join(ROOT, 'packages'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const dir = join(ROOT, 'packages', entry.name)
    const file = Bun.file(join(dir, 'package.json'))
    if (!(await file.exists())) continue
    const pkg = (await file.json()) as Pkg
    if (!pkg.private) found.push({ pkg, dir })
  }
  // Dependencies first, so each package's @srdtown deps are on npm before it.
  const names = new Set(found.map(({ pkg }) => pkg.name))
  const ordered: { pkg: Pkg; dir: string }[] = []
  const visit = (item: { pkg: Pkg; dir: string }, seen: Set<string>): void => {
    if (ordered.includes(item)) return
    if (seen.has(item.pkg.name)) throw new Error(`Dependency cycle at ${item.pkg.name}`)
    seen.add(item.pkg.name)
    for (const dep of Object.keys(item.pkg.dependencies ?? {})) {
      const target = names.has(dep) ? found.find(({ pkg }) => pkg.name === dep) : undefined
      if (target) visit(target, seen)
    }
    ordered.push(item)
  }
  for (const item of found) visit(item, new Set())
  return ordered
}

async function onNpm(name: string, version: string): Promise<boolean> {
  const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2f')}/${version}`)
  return response.ok
}

async function assertNoWorkspaceProtocol(tgz: string, name: string): Promise<void> {
  const manifest = JSON.parse(await $`tar -xzOf ${tgz} package/package.json`.text()) as Record<
    string,
    unknown
  >
  for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
    const deps = manifest[field]
    if (deps && typeof deps === 'object') {
      for (const [dep, range] of Object.entries(deps)) {
        if (typeof range === 'string' && range.startsWith('workspace:')) {
          throw new Error(`${name}: ${field}.${dep} is still ${range}; refusing to publish`)
        }
      }
    }
  }
}

const packDir = mkdtempSync(join(tmpdir(), 'srdtown-publish-'))
const failed: string[] = []
try {
  await $`bun run build`.cwd(ROOT)
  for (const { pkg, dir } of await readPackages()) {
    if (!dryRun && (await onNpm(pkg.name, pkg.version))) {
      console.log(`skip ${pkg.name}@${pkg.version}: already on npm`)
      continue
    }
    try {
      const tgz = (await $`bun pm pack --destination ${packDir} --quiet`.cwd(dir).text()).trim()
      await assertNoWorkspaceProtocol(tgz, pkg.name)
      if (dryRun) {
        console.log(`packed ${pkg.name}@${pkg.version} (dry run)`)
        continue
      }
      const provenance = process.env['GITHUB_ACTIONS'] ? ['--provenance'] : []
      await $`npm publish ${tgz} --access public ${provenance}`
      console.log(`published ${pkg.name}@${pkg.version}`)
      const output = process.env['CHANGESETS_OUTPUT']
      if (output) {
        const event = { type: 'git-tag', tag: `${pkg.name}@${pkg.version}`, packageName: pkg.name }
        appendFileSync(output, `${JSON.stringify(event)}\n`)
      }
    } catch (error) {
      console.error(`failed ${pkg.name}@${pkg.version}:`, error)
      failed.push(pkg.name)
    }
  }
} finally {
  rmSync(packDir, { recursive: true, force: true })
}
if (failed.length > 0) {
  console.error(`\n${failed.length} package(s) failed: ${failed.join(', ')}`)
  process.exit(1)
}
