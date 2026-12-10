import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import pkg from '../package.json'

// Every file directly in src/, src/react/ and src/vue/ is a public entry with
// its own subpath (lodash style); src/internal/ is not. There is no root entry.
const ROOT = join(import.meta.dir, '..')
const SRC = join(ROOT, 'src')
const entries = ['', 'react/', 'vue/']
  .flatMap(dir =>
    readdirSync(join(SRC, dir))
      .filter(file => file.endsWith('.ts'))
      .map(file => `${dir}${file.replace(/\.ts$/, '')}`)
  )
  .sort()

const elements = entries.filter(
  entry =>
    !entry.includes('/') && /\bdefine\('st-/.test(readFileSync(join(SRC, `${entry}.ts`), 'utf8'))
)

describe('entries', () => {
  test('every src file has its own subpath export', () => {
    const exported = Object.keys(pkg.exports)
      .filter(
        key => !key.startsWith('./astro/') && !key.endsWith('.css') && key !== './package.json'
      )
      .map(key => key.slice(2))
      .sort()
    expect(exported).toEqual(entries)
  })

  test('every src file is a build entry', () => {
    const config = readFileSync(join(ROOT, 'bunup.config.ts'), 'utf8')
    const built = [...config.matchAll(/'src\/([\w/-]+)\.ts'/g)].map(([, name]) => name).sort()
    expect(built).toEqual(entries)
  })

  // Lit first, then a wrapper for each framework: every element has a React,
  // a Vue and an Astro component (Svelte needs only the types in svelte.ts).
  test('every element has React, Vue and Astro wrappers and Svelte types', () => {
    expect(elements.length).toBeGreaterThan(20)
    expect(elements.filter(entry => entries.includes(`react/${entry}`))).toEqual(elements)
    expect(elements.filter(entry => entries.includes(`vue/${entry}`))).toEqual(elements)
    const astro = Object.keys(pkg.exports)
      .filter(key => key.startsWith('./astro/'))
      .map(key => key.slice('./astro/'.length))
      .sort()
    expect(astro).toEqual(elements)
    const svelte = readFileSync(join(SRC, 'svelte.ts'), 'utf8')
    for (const entry of elements) {
      const tag = /define\('(st-[\w-]+)'/.exec(readFileSync(join(SRC, `${entry}.ts`), 'utf8'))?.[1]
      expect(svelte).toContain(`'${tag}':`)
    }
  })

  test('every element is server-rendered by ssr', () => {
    const ssr = readFileSync(join(SRC, 'ssr.ts'), 'utf8')
    for (const entry of elements) expect(ssr).toContain(`import './${entry}'`)
  })

  test('every export points at a file the package ships', () => {
    for (const target of Object.values(pkg.exports)) {
      const path = typeof target === 'string' ? target : target.import.default
      if (path.startsWith('./dist/') || path === './package.json') continue
      expect(pkg.files.some(dir => path.startsWith(`./${dir}/`) || path === `./${dir}`)).toBe(true)
    }
  })

  test('there is no root entry', () => {
    expect(Object.keys(pkg.exports)).not.toContain('.')
  })
})

describe('role tokens', () => {
  // Elements read only --st-* roles (through their private --_* copies), never a raw colour
  // outside the fallbacks in internal/styles.ts, so a site's theme reaches everything.
  test('no element hard-codes a colour', () => {
    for (const entry of elements) {
      const code = readFileSync(join(SRC, `${entry}.ts`), 'utf8')
      expect({ entry, colours: code.match(/#[0-9a-f]{3,8}\b/gi) ?? [] }).toEqual({
        entry,
        colours: []
      })
    }
  })

  test('the Sage theme sets every role the elements read', () => {
    const styles = readFileSync(join(SRC, 'internal', 'styles.ts'), 'utf8')
    const roles = new Set([...styles.matchAll(/var\((--st-[\w-]+)/g)].map(([, role]) => role ?? ''))
    const sage = readFileSync(join(ROOT, 'themes', 'sage.css'), 'utf8')
    const optional = new Set([
      '--st-text-sm',
      '--st-text-md',
      '--st-text-lg',
      '--st-text-xl',
      '--st-border-width',
      '--st-motion',
      '--st-tap',
      '--st-space-1',
      '--st-space-2',
      '--st-space-3',
      '--st-space-4',
      '--st-space-5',
      '--st-space-6'
    ])
    for (const role of roles)
      if (!optional.has(role))
        expect({ role, set: sage.includes(`${role}:`) }).toEqual({ role, set: true })
  })
})
