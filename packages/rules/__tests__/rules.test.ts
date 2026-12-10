import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  collapseSpace,
  findExtractDir,
  findHits,
  fold,
  formatHit,
  joinWraps,
  pickLatest,
  runFind,
  snippets,
  splitPages,
  termPattern,
  withPageMarkers
} from '../src/index'

// An invented game, "Lantern Hollow": no real rules text anywhere in these tests.
const CORE = [
  '<!-- page 1 -->',
  'Lantern Hollow',
  '<!-- page 2 -->',
  'When a Wick runs dry, the keeper rolls the Ember Die. On a',
  'six the flame catches and the Wick is re-',
  'lit for one scene.',
  '<!-- page 3 -->',
  'Ember Dice are kept by the keeper.'
].join('\n')

describe('fold', () => {
  test('folds typography to plain forms', () => {
    expect(fold('“Wick’s” — ﬁre… H₂O ×')).toBe('"Wick\'s" - fire... H2O x')
  })
  test('drops soft hyphens and folds odd spaces', () => {
    expect(fold('Em­ber Die')).toBe('Ember Die')
  })
  test('joinWraps joins a split word and keeps a compound', () => {
    expect(joinWraps('re-\nlit the Wick-\nKeeper')).toBe('relit the Wick-Keeper')
  })
  test('joinWraps keeps a dash at a line end between two words', () => {
    expect(joinWraps('the flame\u2014\nand the wick')).toBe('the flame- and the wick')
    expect(joinWraps('kin\u00ad\ndling')).toBe('kindling')
    expect(joinWraps('the flame -\nand')).toBe('the flame - and')
    expect(joinWraps('long-\n\nrange')).toBe('long- range')
    expect(joinWraps('re-\r\nlit')).toBe('relit')
    expect(joinWraps('caf\u00e9-\nterie two\u2011handed')).toBe('caf\u00e9terie two-handed')
  })
  test('collapseSpace', () => {
    expect(collapseSpace('  a \n\t b ')).toBe('a b')
  })
})

describe('pages', () => {
  test('splitPages reads the markers', () => {
    const pages = splitPages(CORE)
    expect([...pages.keys()]).toEqual([1, 2, 3])
    expect(pages.get(3)?.trim()).toBe('Ember Dice are kept by the keeper.')
  })
  test('a text with no marker is page 1', () => {
    expect(splitPages('just errata')).toEqual(new Map([[1, 'just errata']]))
  })
  test('dropLines removes layout lines', () => {
    const pages = splitPages('<!-- page 4 -->\n12\nA line\nT3', { dropLines: /^\s*(\d+|T\d)\s*$/ })
    expect(pages.get(4)).toBe('\nA line')
  })
  test('a global dropLines pattern drops every match', () => {
    expect(splitPages('<!-- page 1 -->\n1\n2\n3\nA', { dropLines: /^\d+$/g }).get(1)).toBe('\nA')
  })
  test('text before the first marker is page 0; a repeated page adds to itself', () => {
    const pages = splitPages('Preface\n<!-- page 1 -->\na\n<!-- page 1 -->\nb')
    expect(pages.get(0)).toBe('Preface\n')
    expect(pages.get(1)).toBe('\na\n\n\nb')
  })
  test('CRLF line ends read as LF', () => {
    expect(splitPages('<!-- page 1 -->\r\na\r\nb').get(1)).toBe('\na\nb')
  })
  test('withPageMarkers numbers pdftotext pages', () => {
    expect(withPageMarkers('one\n\ftwo  \n\f')).toBe('<!-- page 1 -->\none\n\n<!-- page 2 -->\ntwo')
  })
})

describe('search', () => {
  test('termPattern matches by word-start prefix across spaces', () => {
    const pattern = termPattern('ember  di')
    expect('the Ember Die'.match(pattern)).toEqual(['Ember Di'])
    expect('remember dice'.match(termPattern('ember'))).toBeNull()
  })
  test('termPattern anchors at a word start in any script', () => {
    expect('\u00dcber'.match(termPattern('ber'))).toBeNull()
    expect('x\u00e9lan \u00e9lan'.match(termPattern('\u00e9lan'))).toEqual(['\u00e9lan'])
  })
  test('termPattern refuses a term that folds to nothing', () => {
    expect(() => termPattern('\u00ad')).toThrow(RangeError)
  })
  test('snippets accepts a pattern without the g flag', () => {
    expect(snippets('a b', /a/i)).toEqual(['a b'])
  })
  test('termPattern escapes regex characters', () => {
    expect('cost (2)'.match(termPattern('(2)'))).toEqual(['(2)'])
  })
  test('snippets merge overlapping hits and mark cuts', () => {
    const text = 'a b c Wick d e Wick f g h i j k l m'
    expect(snippets(text, termPattern('wick'), 4)).toEqual(['…b c Wick d e Wick f g…'])
  })
  test('findHits cites book and page, across a line-end hyphen', () => {
    const hits = findHits([{ label: 'Core', text: CORE }], 'relit')
    expect(hits.map(formatHit)).toEqual([
      'Core p.2: When a Wick runs dry, the keeper rolls the Ember Die. On a six the flame catches and the Wick is relit for one scene.'
    ])
  })
  test('findHits finds every page', () => {
    expect(findHits([{ label: 'Core', text: CORE }], 'ember di').map(hit => hit.page)).toEqual([
      2, 3
    ])
  })
})

describe('books', () => {
  test('pickLatest takes the newest edition by numeric collation', () => {
    const core = { id: 'Core', file: /^lantern hollow core/i }
    const zine = { id: 'Zine', file: /^moth zine/i }
    const picked = pickLatest(
      [core, zine],
      ['Lantern Hollow Core 2.9.txt', 'Lantern Hollow Core 2.10.txt', 'notes.txt']
    )
    expect(picked.get(core)).toBe('Lantern Hollow Core 2.10.txt')
    expect(picked.has(zine)).toBe(false)
  })
  test('pickLatest ranks a numbered edition above an unnumbered file', () => {
    const core = { id: 'Core', file: /^core( \d|\.txt)/i }
    expect(pickLatest([core], ['Core.txt', 'Core 2.10.txt']).get(core)).toBe('Core 2.10.txt')
    expect(pickLatest([core], ['Core 2.0.txt', 'Core 2.0a.txt']).get(core)).toBe('Core 2.0a.txt')
    expect(pickLatest([core], ['Core 2.0a (2024).txt', 'Core 2.1 (2023).txt']).get(core)).toBe(
      'Core 2.1 (2023).txt'
    )
    expect(pickLatest([core], ['Core (2023).txt', 'Core 2.0.txt']).get(core)).toBe('Core 2.0.txt')
    expect(pickLatest([core], ['Core 2.9', 'Core 2.10']).get(core)).toBe('Core 2.10')
    expect(pickLatest([core], ['Core 2.0.txt', 'Core 3d6 Edition 1.txt']).get(core)).toBe(
      'Core 2.0.txt'
    )
  })
  test('pickLatest reads underscore names and ignores a global flag', () => {
    const srd = { id: 'SRD', file: /^LH_SRD/gi }
    const files = ['LH_SRD_2_2026_08_25.txt', 'LH_SRD_3_2027_01_10.txt']
    expect(pickLatest([srd], files).get(srd)).toBe('LH_SRD_3_2027_01_10.txt')
  })
})

describe('extract dir and CLI', () => {
  const root = mkdtempSync(join(tmpdir(), 'srdtown-rules-'))
  const repo = join(root, 'site')
  const sibling = join(root, 'lantern-rules', 'extracted')
  mkdirSync(repo, { recursive: true })
  mkdirSync(join(sibling, 'raw'), { recursive: true })
  writeFileSync(join(sibling, 'Lantern Hollow Core.txt'), CORE)
  writeFileSync(join(sibling, 'raw', 'Lantern Hollow Core.txt'), CORE)

  test('findExtractDir prefers the env, then finds a sibling rules repo', () => {
    expect(findExtractDir({ repoRoot: repo, rulesRepo: 'lantern-rules', env: {} })).toBe(sibling)
    expect(
      findExtractDir({
        repoRoot: repo,
        rulesRepo: 'lantern-rules',
        env: { RULES_EXTRACT_DIR: '/typo' }
      })
    ).toBe('/typo')
    expect(findExtractDir({ repoRoot: repo, env: {} })).toBeUndefined()
  })

  test('runFind prints hits and a summary', () => {
    const lines: string[] = []
    const code = runFind(['ember', 'di', `--dir=${sibling}`, '--limit=1'], {
      log: l => lines.push(l)
    })
    expect(code).toBe(0)
    expect(lines[0]).toStartWith('Lantern Hollow Core p.2: ')
    expect(lines[1]).toContain('2 passages with "ember di" in 1 text')
    expect(lines[1]).toContain('Showing 1')
  })

  test('runFind finds a sibling rules repo by name', () => {
    const lines: string[] = []
    const cwd = process.cwd()
    process.chdir(repo)
    try {
      expect(
        runFind(['keeper', '--rules-repo=lantern-rules'], {
          env: { RULES_EXTRACT_DIR: '/elsewhere' },
          log: l => lines.push(l)
        })
      ).toBe(0)
    } finally {
      process.chdir(cwd)
    }
    expect(lines[0]).toStartWith('Lantern Hollow Core p.2: ')
  })

  test('runFind searches nested folders, and the raw layer only with --raw', () => {
    const nested = join(root, 'nested')
    mkdirSync(join(nested, 'srd'), { recursive: true })
    mkdirSync(join(nested, 'raw', 'srd'), { recursive: true })
    writeFileSync(join(nested, 'srd', 'LH_SRD_1.txt'), CORE)
    writeFileSync(join(nested, 'raw', 'srd', 'LH_SRD_1.txt'), CORE)
    const flow: string[] = []
    runFind(['keeper'], { dir: nested, log: l => flow.push(l) })
    expect(flow[0]).toStartWith('srd/LH_SRD_1 p.2: ')
    expect(flow.at(-1)).toContain('in 1 text ')
    const raw: string[] = []
    runFind(['keeper', '--raw'], { dir: nested, log: l => raw.push(l) })
    expect(raw.at(-1)).toContain('in 1 text ')
  })

  test('runFind --raw reads the raw layer', () => {
    const lines: string[] = []
    runFind(['keeper', '--raw'], { dir: sibling, log: l => lines.push(l) })
    expect(lines.at(-1)).toContain(join(sibling, 'raw'))
  })

  test('runFind rejects a bad flag or no term', () => {
    const errors: string[] = []
    expect(runFind(['--nope'], { dir: sibling, error: e => errors.push(e) })).toBe(2)
    expect(runFind(['x', '--bogus'], { dir: sibling, error: e => errors.push(e) })).toBe(2)
    expect(errors[0]).toStartWith('Usage')
    expect(runFind(['x'], { dir: join(root, 'missing'), error: e => errors.push(e) })).toBe(1)
    expect(errors.at(-1)).toStartWith('No rules extract at')
    const file = join(sibling, 'Lantern Hollow Core.txt')
    expect(runFind(['x', `--dir=${file}`], { error: e => errors.push(e) })).toBe(1)
    expect(runFind(['\u00ad'], { dir: sibling, error: e => errors.push(e) })).toBe(2)
    expect(runFind(['x', '--dir='], { error: e => errors.push(e) })).toBe(2)
    expect(runFind(['x', '--limit='], { dir: sibling, error: e => errors.push(e) })).toBe(2)
    expect(runFind(['x', '--rules-repo='], { error: e => errors.push(e) })).toBe(2)
    expect(runFind(['x', '--limit= '], { dir: sibling, error: e => errors.push(e) })).toBe(2)
  })
})
