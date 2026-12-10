import { describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  type BookSpecAnswers,
  collectProse,
  compareWithLock,
  fidelityStamp,
  formatLockEntry,
  Library,
  type LockFile,
  lockFromResults,
  loadLibrary,
  lockMismatches,
  parseLockEntry,
  type ProseItem,
  prepareBook,
  proseHash,
  pruneLock,
  ratchetProblems,
  runLockGate,
  serializeLock,
  verifyProse
} from '../src/fidelity/index'

// An invented game, "Lantern Hollow". None of this is any real book's text.
const CORE: BookSpecAnswers = { id: 'Core', answers: [{ source: 'Lantern Hollow Core' }] }
const ZINE: BookSpecAnswers = { id: 'Zine', answers: [{ source: 'Moth Zine' }] }
const corePages = new Map([
  [1, 'LANTERN HOLLOW'],
  [
    4,
    'When a Wick runs dry, the keeper rolls the Ember Die. On a six the flame catches and the Wick is relit for one scene.'
  ],
  [5, '4\nThe Moth Court meets at dusk beneath the hollow oak, and every lantern must be dimmed.'],
  [
    9,
    'Ash Wardens patrol the outer lanes. They carry a hooked pole, a bell, and a pouch of salt for warding.'
  ],
  [20, 'Keepers may spend a Spark to reroll the Ember Die once per scene.']
])
const zinePages = new Map([[2, 'A Moth Lantern burns blue and never smokes, even in the rain.']])
const library = new Library([
  prepareBook({ spec: CORE, layer: 'flow', file: 'Lantern Hollow Core 1.0.txt', pages: corePages }),
  prepareBook({ spec: ZINE, layer: 'flow', file: 'Moth Zine 1.txt', pages: zinePages })
])

const item = (text: string, extra: Partial<ProseItem> = {}): ProseItem => ({
  key: `rules.json#x.${text.slice(0, 12)}`,
  file: 'rules.json',
  entityId: 'x',
  entityName: 'X',
  path: '.text',
  field: 'text',
  kind: 'prose',
  text,
  anchors: [{ source: 'Lantern Hollow Core', page: 4 }],
  structural: false,
  ...extra
})

const verdictOf = (it: ProseItem, options = {}) => {
  const [result] = verifyProse(library, [it], options)
  return `${result?.verdict}${result?.reason ? ` ${result.reason}` : ''}`
}

describe('hash and stamp', () => {
  test('proseHash ignores typography and whitespace, not words', () => {
    expect(proseHash('the keeper’s  die')).toBe(proseHash("the keeper's die"))
    expect(proseHash('the keeper')).not.toBe(proseHash('the keepers'))
    expect(proseHash('x')).toMatch(/^[0-9a-f]{16}$/)
  })
  test('fidelityStamp binds the verdict to the evidence', () => {
    const a = fidelityStamp('Wick', 'verbatim', undefined, 'Core p.4 Wick')
    expect(a).toMatch(/^[0-9a-f]{12}$/)
    expect(fidelityStamp('Wick', 'verbatim', undefined, 'Core p.5 Wick')).not.toBe(a)
    expect(fidelityStamp('Wick', 'deviation', 'x', 'Core p.4 Wick')).not.toBe(a)
  })
})

describe('verifyProse', () => {
  test('verbatim near the cited page, across typography', () => {
    expect(verdictOf(item('the keeper rolls the Ember Die.'))).toBe('verbatim')
    expect(
      verdictOf(
        item('Moth Court meets at dusk —', {
          anchors: [{ source: 'Lantern Hollow Core', page: 5 }]
        })
      )
    ).toBe('verbatim')
  })
  test('elsewhere in the cited book, or in another book', () => {
    expect(verdictOf(item('spend a Spark to reroll the Ember Die'))).toBe('verbatim elsewhere')
    expect(verdictOf(item('A Moth Lantern burns blue and never smokes'))).toBe(
      'verbatim other-book'
    )
  })
  test('a rewrite the site allows is a deviation, near the cited page only', () => {
    const rewrites = (it: ProseItem) =>
      it.text.includes('{die}')
        ? [{ text: it.text.replace('{die}', 'the Ember Die'), rule: 'die-token' }]
        : []
    expect(verdictOf(item('the keeper rolls {die}.'), { rewrites })).toBe('deviation die-token')
    // Far from the cited page the rewrite's exact match does not count; the near-miss path
    // still finds it, on the page where it is.
    const [far] = verifyProse(library, [item('reroll {die} once per scene')], { rewrites })
    expect(far?.page).toBe(20)
  })
  test('a ruling decides text the books do not hold', () => {
    const ruling = (it: ProseItem) =>
      it.text === 'See below.' ? { verdict: 'authored' as const, reason: 'boilerplate' } : undefined
    expect(verdictOf(item('See below.'), { ruling })).toBe('authored boilerplate')
  })
  test('near-misses are classified', () => {
    const at9 = { anchors: [{ source: 'Lantern Hollow Core', page: 9 }] }
    expect(
      verdictOf(item('Ash Wardens patroll the outer lanes. They carry a hooked pole.', at9))
    ).toBe('unverified typo')
    expect(
      verdictOf(
        item(
          'Ash Wardens patrol the outer lanes. They carry a bell, and a pouch of salt for warding.',
          at9
        )
      )
    ).toBe('unverified omission')
    expect(
      verdictOf(
        item(
          'Ash Wardens patrol the outer lanes at night. They carry a hooked pole, a bell, and a pouch of salt for warding.',
          at9
        )
      )
    ).toBe('unverified added-text')
    expect(
      verdictOf(
        item(
          'Ash Wardens walk the far roads. They hold a long staff, a bell, and a pouch of salt for warding.',
          at9
        )
      )
    ).toBe('unverified paraphrase')
  })
  test('a site deviation hook names a hunk', () => {
    const at9 = { anchors: [{ source: 'Lantern Hollow Core', page: 9 }] }
    const deviation = (hunk: { d: string[]; b: string[] }) =>
      hunk.d.length === 0 && hunk.b.join(' ') === 'a hooked pole' ? 'pole-dropped' : undefined
    expect(
      verdictOf(
        item(
          'Ash Wardens patrol the outer lanes. They carry a bell, and a pouch of salt for warding.',
          at9
        ),
        {
          deviation
        }
      )
    ).toBe('deviation pole-dropped')
  })
  test('a spelling normaliser files a spelling difference', () => {
    const at9 = { anchors: [{ source: 'Lantern Hollow Core', page: 9 }] }
    const normalizeSpelling = (t: string) => (t === 'lanes' ? 'lanez' : t)
    expect(
      verdictOf(
        item(
          'Ash Wardens patrol the outer lanez. They carry a hooked pole, a bell, and a pouch of salt for warding.',
          at9
        ),
        {
          normalizeSpelling
        }
      )
    ).toBe('unverified spelling')
  })
  test('sentences found apart but not together', () => {
    const text =
      'Keepers may spend a Spark to reroll the Ember Die once per scene. The Moth Court meets at dusk beneath the hollow oak.'
    expect(verdictOf(item(text, { anchors: [{ source: 'Lantern Hollow Core', page: 20 }] }))).toBe(
      'unverified split-merged'
    )
  })
  test('no local text, structural text, and no match', () => {
    expect(
      verdictOf(
        item('Totally absent words here.', { anchors: [{ source: 'Lost Supplement', page: 3 }] })
      )
    ).toBe('unverified-source')
    expect(verdictOf(item('Totally absent words here.', { structural: true }))).toBe(
      'authored structural'
    )
    expect(verdictOf(item('Totally absent words here.'))).toBe('unverified no-match')
  })
  test('a name matches whole words only', () => {
    const name = (text: string) => item(text, { kind: 'name', field: 'name' })
    expect(verdictOf(name('Ember Die'))).toBe('verbatim')
    expect(verdictOf(name('Emb'))).not.toStartWith('verbatim')
  })
  test('numbers count: a dropped or run-together number is not verbatim', () => {
    const lib = new Library([
      prepareBook({
        spec: CORE,
        layer: 'flow',
        file: 'c',
        pages: new Map([[3, 'The flame deals 12 harm to every moth within reach of the lantern.']])
      })
    ])
    const at3 = { anchors: [{ source: 'Lantern Hollow Core', page: 3 }] }
    const run = (text: string) => verifyProse(lib, [item(text, at3)])[0]?.verdict
    expect(run('The flame deals 12 harm to every moth within reach of the lantern.')).toBe(
      'verbatim'
    )
    expect(run('The flame deals harm to every moth within reach of the lantern.')).toBe(
      'unverified'
    )
    expect(run('The flame deals 1-2 harm to every moth within reach of the lantern.')).toBe(
      'unverified'
    )
  })
  test('a dropped number and unit, or a number glued to a unit, is drift', () => {
    const lib = new Library([
      prepareBook({
        spec: CORE,
        layer: 'flow',
        file: 'c',
        pages: new Map([
          [6, 'A hooked pole deals 3 SP harm to a moth and costs 2SP to mend after the fight.']
        ])
      })
    ])
    const at6 = { anchors: [{ source: 'Lantern Hollow Core', page: 6 }] }
    const run = (text: string) => verifyProse(lib, [item(text, at6)])[0]?.verdict
    expect(run('A hooked pole deals harm to a moth and costs 2SP to mend after the fight.')).toBe(
      'unverified'
    )
    expect(
      run('A hooked pole deals 3 SP harm to a moth and costs SP to mend after the fight.')
    ).toBe('unverified')
  })
  test('a long omission across a page break is drift, a running header is not', () => {
    const lib = new Library([
      prepareBook({
        spec: CORE,
        layer: 'flow',
        file: 'c',
        pages: new Map([
          [11, 'When the last lantern gutters out, the keeper sighs and the'],
          [
            12,
            'LANTERN HOLLOW 12 hollow grows cold and every moth flies home before the dawn bell rings.'
          ],
          [
            13,
            'Wardens keep the outer lanes quiet at all hours of the long night. Their bells and poles hang by the old gate of the'
          ],
          [
            14,
            'east wall each night, and the salt jars wait beside them until the first frost of the year.'
          ]
        ])
      })
    ])
    const at = (page: number) => ({ anchors: [{ source: 'Lantern Hollow Core', page }] })
    const run = (text: string, page: number) => {
      const [r] = verifyProse(lib, [item(text, at(page))])
      return `${r?.verdict} ${r?.reason ?? ''}`.trim()
    }
    expect(
      run(
        'When the last lantern gutters out, the keeper sighs and the hollow grows cold and every moth flies home before the dawn bell rings.',
        11
      )
    ).toBe('verbatim artefact')
    expect(
      run(
        'Wardens keep the outer lanes quiet at all hours of the long night. Their bells and poles hang, and the salt jars wait beside them until the first frost of the year.',
        13
      )
    ).toBe('unverified omission')
  })
  test('lockFromResults writes one entry per string', () => {
    const results = verifyProse(library, [item('the keeper rolls the Ember Die.')])
    const lock = lockFromResults(results, { 'Lantern Hollow Core': 'Lantern Hollow Core 1.0' })
    const entry = parseLockEntry(Object.values(lock.entries)[0])
    expect(entry).toMatchObject({
      hash: proseHash('the keeper rolls the Ember Die.'),
      verdict: 'verbatim'
    })
  })
  test('lockMismatches compares re-verified results with the lock', () => {
    const it = item('the keeper rolls the Ember Die.')
    const results = verifyProse(library, [it])
    const lock = lockFromResults(results, {})
    expect(lockMismatches(results, lock)).toEqual([])
    const [first] = results
    if (!first) throw new Error('no result')
    const moved = { ...first, stamp: '000000000000' }
    expect(lockMismatches([moved], lock)[0]?.problem).toContain('stamp differs')
    const ruled = { ...first, verdict: 'deviation' as const, reason: 'markup' }
    expect(lockMismatches([ruled], lock, { reasons: ['markup'] })[0]?.problem).toContain(
      'locked as verbatim'
    )
    expect(lockMismatches(results, { editions: {}, entries: {} })[0]?.problem).toBe('no lock entry')
  })
  test('several cited pages in one book each count as near', () => {
    const anchors = [
      { source: 'Lantern Hollow Core', page: 4 },
      { source: 'Lantern Hollow Core', page: 20 }
    ]
    expect(verdictOf(item('spend a Spark to reroll the Ember Die', { anchors }))).toBe('verbatim')
  })
  test('a source the library lacks still makes another book other-book', () => {
    const anchors = [{ source: 'Unknown Supplement', page: 3 }]
    expect(verdictOf(item('A Moth Lantern burns blue and never smokes', { anchors }))).toBe(
      'verbatim other-book'
    )
  })
  test('a booklet no layer names falls back to the whole source', () => {
    expect(library.booksFor({ source: 'Lantern Hollow Core', booklet: 'Appendix' })).toHaveLength(1)
    expect(library.isLocal({ source: 'Lantern Hollow Core', booklet: 'Appendix' })).toBe(true)
  })
  test('lockFromResults refuses a reason or an edition a lock could not read back', () => {
    const [bad] = verifyProse(library, [item('See below.')], {
      ruling: () => ({ verdict: 'authored', reason: 'Bad Reason' })
    })
    expect(() => lockFromResults(bad ? [bad] : [], {})).toThrow(RangeError)
    expect(() => lockFromResults([], { Core: 'Hope: the long subtitle of the core book' })).toThrow(
      RangeError
    )
    const [ok] = verifyProse(library, [item('See below.')], {
      ruling: () => ({ verdict: 'authored', reason: 'rule_2' })
    })
    const lock = lockFromResults(ok ? [ok] : [], {}, { reasons: ['rule_2'] })
    const diff = compareWithLock(
      ok ? [ok.item] : [],
      { ...lock, $comment: COMMENT },
      { comment: COMMENT, reasons: ['rule_2'] }
    )
    expect(diff.malformed).toEqual([])
  })
})

describe('collectProse', () => {
  test('walks rows, inherits anchors, and names fields', () => {
    const items = collectProse(
      {
        'wardens.json': [
          {
            slug: 'ash-warden',
            name: 'Ash Warden',
            source: { book: 'Lantern Hollow Core', page: 9 },
            gear: [{ name: 'Hooked Pole', text: 'Reaches far.' }],
            table: { '1': 'A bell rings.', '2-5': 'Salt spills.' },
            layout: { title: 'Wardens' },
            stat: { type: 'stats', text: 'skip me' },
            zine: { source: 'Moth Zine', page: 2, text: 'Blue flame.' }
          }
        ]
      },
      {
        structuralKeys: ['layout'],
        skipObject: v => v.type === 'stats',
        skipKeys: ['slug', 'source', 'page', 'type']
      }
    )
    expect(items.map(i => [i.key, i.kind, i.field, i.structural, i.anchors[0]?.source])).toEqual([
      ['wardens.json#ash-warden.name', 'name', 'name', false, 'Lantern Hollow Core'],
      ['wardens.json#ash-warden.gear[0].name', 'name', 'name', false, 'Lantern Hollow Core'],
      ['wardens.json#ash-warden.gear[0].text', 'prose', 'text', false, 'Lantern Hollow Core'],
      ['wardens.json#ash-warden.table.1', 'prose', 'table', false, 'Lantern Hollow Core'],
      ['wardens.json#ash-warden.table.2-5', 'prose', 'table', false, 'Lantern Hollow Core'],
      ['wardens.json#ash-warden.layout.title', 'prose', 'title', true, 'Lantern Hollow Core'],
      ['wardens.json#ash-warden.zine.text', 'prose', 'text', false, 'Moth Zine']
    ])
    expect(items[0]?.anchors[0]?.page).toBe(9)
  })
  test('two strings with one key are refused', () => {
    expect(() =>
      collectProse({ 'f.json': [{ slug: '3', text: 'A' }, {}, {}, { text: 'B' }] })
    ).toThrow('share the key')
  })
})

const COMMENT = 'Generated by the Lantern Hollow fidelity check. Holds no book text.'
const options = { comment: COMMENT, reasons: ['die-token'] }

describe('the lock', () => {
  const live = [
    { key: 'a', text: 'Wick' },
    { key: 'b', text: 'Ember' }
  ]
  const entry = (text: string, verdict = 'verbatim', reason?: string) =>
    formatLockEntry({
      hash: proseHash(text),
      stamp: 'abcdef012345',
      verdict: verdict as 'verbatim',
      ...(reason ? { reason } : {})
    })
  const file: LockFile = {
    $comment: COMMENT,
    editions: { Core: 'Lantern Hollow Core 1.0' },
    entries: { a: entry('Wick'), b: entry('Embers'), gone: entry('x'), bad: 'nope' }
  }

  test('parseLockEntry checks format, verdict and reason', () => {
    expect(parseLockEntry(entry('Wick', 'deviation', 'die-token'), ['die-token'])).toMatchObject({
      verdict: 'deviation',
      reason: 'die-token'
    })
    expect(parseLockEntry(entry('Wick', 'deviation', 'die-token'))).toBe(
      'unknown reason "die-token"'
    )
    expect(parseLockEntry('0123456789abcdef 0123456789ab maybe')).toBe('unknown verdict "maybe"')
    expect(parseLockEntry(3)).toBe('not a string')
  })

  test('compareWithLock finds new, edited, stale and malformed entries', () => {
    const diff = compareWithLock([...live, { key: 'c', text: 'new' }], file, options)
    expect(diff.unverified.map(u => [u.item.key, u.was ? 'edited' : 'new'])).toEqual([
      ['b', 'edited'],
      ['c', 'new']
    ])
    expect(diff.stale).toEqual(['gone'])
    expect(diff.malformed.map(m => m.key)).toEqual(['bad'])
  })

  test('editions that are not an object are malformed', () => {
    const shaped = { ...file, editions: ['a sentence of book text'] } as unknown as LockFile
    expect(compareWithLock(live, shaped, options).malformed.map(m => m.key)).toContain('editions')
  })

  test('the shape outside entries must be inert', () => {
    const shaped = {
      ...file,
      $comment: 'a sentence of book text could hide here',
      editions: { Core: 'The keeper rolls the Ember Die. On a six the flame catches' },
      extra: 1
    } as unknown as LockFile
    const keys = compareWithLock(live, shaped, options).malformed.map(m => m.key)
    expect(keys).toContain('$comment')
    expect(keys).toContain('editions.Core')
    expect(keys).toContain('extra')
  })

  test('pruneLock drops stale entries; serializeLock sorts', () => {
    const pruned = pruneLock(file, live)
    expect(Object.keys(pruned.entries)).toEqual(['a', 'b'])
    const text = serializeLock({ ...file, entries: { z: entry('z'), a: entry('a') } }, options)
    expect(text.indexOf('"a"')).toBeLessThan(text.indexOf('"z"'))
    expect(JSON.parse(text).$comment).toBe(COMMENT)
  })

  test('ratchetProblems flags a rise and a fall', () => {
    expect(
      ratchetProblems({ deviation: 2 }, { deviation: 2, unverified: 0, 'unverified-source': 0 })
    ).toEqual([])
    expect(
      ratchetProblems({}, { deviation: 1, unverified: 0, 'unverified-source': 0 })[0]
    ).toContain('a rise')
    expect(
      ratchetProblems({ unverified: 3 }, { deviation: 0, unverified: 1, 'unverified-source': 0 })[0]
    ).toContain('lock the gain in')
  })
})

describe('runLockGate and loadLibrary', () => {
  const dir = mkdtempSync(join(tmpdir(), 'srdtown-fidelity-'))
  const lockPath = join(dir, 'fidelity.lock.json')
  const baselinePath = join(dir, 'baseline.json')
  const items = [{ key: 'a', text: 'Wick' }]
  const run = (argv: string[], list = items) => {
    const out: string[] = []
    const code = runLockGate(argv, {
      ...options,
      items: list,
      lockPath,
      baselinePath,
      fix: 'bun tools/fidelity.ts --update',
      log: l => out.push(l),
      error: l => out.push(l)
    })
    return { code, out: out.join('\n') }
  }

  test('fails on a missing lock, passes a covered one, and prunes', () => {
    expect(run([]).code).toBe(1)
    const lock = lockFromResults(
      verifyProse(
        library,
        [item('Wick')].map(i => ({ ...i, key: 'a', text: 'Wick' }))
      ),
      {}
    )
    writeFileSync(lockPath, serializeLock(lock, options))
    const result = verifyProse(library, [{ ...item('Wick'), key: 'a', text: 'Wick' }])[0]
    writeFileSync(baselinePath, JSON.stringify({ [result?.verdict ?? '']: 1 }))
    const first = run([])
    expect(first.out).toContain('baseline')
    expect(run(['--update-baseline', '--allow-increase']).code).toBe(0)
    expect(run([]).code).toBe(0)
    const edited = run([], [{ key: 'a', text: 'Wicks' }])
    expect(edited.code).toBe(1)
    expect(edited.out).toContain('a (edited)')
    expect(edited.out).toContain('bun tools/fidelity.ts --update')
    const stale = run([], [])
    expect(stale.out).toContain('no longer exist')
    expect(run(['--prune'], []).code).toBe(0)
    expect(JSON.parse(readFileSync(lockPath, 'utf8')).entries).toEqual({})
  })

  test('a lock without entries is reported, not a crash', () => {
    writeFileSync(lockPath, '{"editions":{}}')
    expect(run(['--prune']).code).toBe(1)
    writeFileSync(lockPath, 'null')
    expect(run([]).code).toBe(1)
  })

  test('--update-baseline refuses a lock that is not current', () => {
    writeFileSync(lockPath, serializeLock({ editions: {}, entries: {} }, options))
    expect(run(['--update-baseline', '--allow-increase']).code).toBe(1)
  })

  test('--update-baseline refuses a rise without --allow-increase', () => {
    writeFileSync(
      lockPath,
      serializeLock(
        {
          editions: {},
          entries: {
            a: formatLockEntry({
              hash: proseHash('Wick'),
              stamp: 'abcdef012345',
              verdict: 'unverified',
              reason: 'typo'
            })
          }
        },
        options
      )
    )
    writeFileSync(baselinePath, '{}')
    expect(run(['--update-baseline']).code).toBe(1)
  })

  test('a corrupt baseline is reported', () => {
    writeFileSync(baselinePath, '[1]')
    const result = run([])
    expect(result.code).toBe(1)
    expect(result.out).toContain('corrupt')
  })

  test('loadLibrary refuses a book with no extract unless it is optional', () => {
    const extract = join(dir, 'empty')
    mkdirSync(extract, { recursive: true })
    const spec = { ...CORE, file: /^lantern hollow core/i }
    expect(() => loadLibrary(extract, [spec])).toThrow('No extract for Core')
    expect(loadLibrary(extract, [{ ...spec, optional: true }]).library.all).toEqual([])
  })

  test('loadLibrary refuses an extract with a layer missing', () => {
    const extract = join(dir, 'flow-only')
    mkdirSync(extract, { recursive: true })
    writeFileSync(join(extract, 'Lantern Hollow Core 1.0.txt'), '<!-- page 1 -->\nx')
    expect(() => loadLibrary(extract, [{ ...CORE, file: /^lantern hollow core/i }])).toThrow(
      'No raw layer for Core'
    )
  })

  test('loadLibrary reads both layers of the latest edition', () => {
    const extract = join(dir, 'extracted')
    mkdirSync(join(extract, 'raw'), { recursive: true })
    const text = '<!-- page 4 -->\nThe keeper rolls the Ember Die.'
    writeFileSync(join(extract, 'Lantern Hollow Core 0.9.txt'), '<!-- page 4 -->\nOld text.')
    writeFileSync(join(extract, 'Lantern Hollow Core 1.0.txt'), text)
    writeFileSync(join(extract, 'raw', 'Lantern Hollow Core 1.0.txt'), text)
    const { library: loaded, editions } = loadLibrary(extract, [
      { ...CORE, file: /^lantern hollow core/i }
    ])
    expect(editions).toEqual({ Core: 'Lantern Hollow Core 1.0' })
    expect(loaded.all.map(b => b.layer)).toEqual(['flow', 'raw'])
    const [result] = verifyProse(loaded, [item('The keeper rolls the Ember Die.')])
    expect(result?.verdict).toBe('verbatim')
  })
})
