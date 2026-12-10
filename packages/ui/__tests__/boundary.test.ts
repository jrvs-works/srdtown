// @randsum/ui extends this package and depends on it, so nothing here may
// depend on or import @randsum/*: that would be a cycle (AGENTS.md).
import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..')

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]
  )
}

describe('@srdtown/ui never reaches into RANDSUM', () => {
  test('no @randsum/* dependency of any kind', () => {
    const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as Record<
      string,
      unknown
    >
    const fields = ['dependencies', 'peerDependencies', 'optionalDependencies', 'devDependencies']
    const names = fields.flatMap(field => Object.keys((manifest[field] ?? {}) as object))
    expect(names.filter(name => name.startsWith('@randsum/'))).toEqual([])
  })

  test('no source file imports @randsum/*', () => {
    const sources = ['src', 'astro'].flatMap(dir => files(join(root, dir)))
    const offenders = sources.filter(file =>
      /from\s+['"]@randsum\/|import\s+['"]@randsum\//.test(readFileSync(file, 'utf8'))
    )
    expect(offenders).toEqual([])
  })
})
