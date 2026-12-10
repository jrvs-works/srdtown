import { describe, expect, test } from 'bun:test'
import {
  brokenErrata,
  diffCollection,
  diffEditions,
  diffEntity,
  type Edition,
  editionPairs,
  errataFor,
  errataLedgerProblems,
  flatten,
  fromSnapshot,
  orderEditions,
  parseErrataLedger,
  snapshotOf,
  wordDiff
} from '../src/index'

// An invented game, "Lantern Hollow".
const edition = (version: string, date: string): Edition => ({
  version,
  date,
  books: ['Core'],
  errata: []
})
const v1 = {
  wardens: [
    { slug: 'ash-warden', name: 'Ash Warden', source: { book: 'Core 1', page: 4 }, hp: 3 },
    { slug: 'old-warden', name: 'Old Warden', hp: 2 }
  ]
}
const v2 = {
  wardens: [
    {
      slug: 'ash-warden',
      name: 'Ash Warden',
      source: { book: 'Core 2', page: 9 },
      hp: 4,
      moves: [{ name: 'Ring', text: 'Ring the bell.' }]
    },
    { slug: 'moth-warden', name: 'Moth Warden', hp: 1 }
  ]
}

describe('editions', () => {
  test('snapshots round-trip and malformed ones are refused', () => {
    const snap = snapshotOf(edition('1.0', '2025-01-01'), ['wardens'], c => v1[c as 'wardens'])
    const data = fromSnapshot(JSON.parse(JSON.stringify(snap)))
    expect(data.all('wardens')).toHaveLength(2)
    expect(data.all('lanterns')).toEqual([])
    expect(() => fromSnapshot({ edition: {}, collections: [] })).toThrow('Bad snapshot')
    expect(data.all('constructor')).toEqual([])
    const badDate = { ...snap, edition: { ...snap.edition, date: '1/1/2025' } }
    expect(() => fromSnapshot(badDate)).toThrow('ISO date')
  })

  test('orderEditions sorts by date and drops a frozen copy of the current one', () => {
    const current = { edition: edition('2.0', '2026-01-01'), current: true, all: () => [] }
    const frozen = [
      { edition: edition('1.1', '2025-06-01'), current: false, all: () => [] },
      { edition: edition('1.0', '2025-01-01'), current: false, all: () => [] },
      { edition: edition('2.0', '2026-01-01'), current: false, all: () => [] },
      { edition: edition('1.0', '2025-01-02'), current: false, all: () => [] }
    ]
    const list = orderEditions(frozen, current)
    expect(list.map(e => e.edition.version)).toEqual(['1.0', '1.1', '2.0'])
    expect(list.at(-1)?.current).toBe(true)
    expect(
      editionPairs(list).map(p => `${p.before.edition.version}>${p.after.edition.version}`)
    ).toEqual(['1.0>1.1', '1.1>2.0'])
  })

  test('flatten keys named lists by name and skips source', () => {
    const leaves = flatten(v2.wardens[0])
    expect([...leaves.keys()]).toEqual([
      'slug',
      'name',
      'hp',
      'moves[Ring].name',
      'moves[Ring].text'
    ])
    expect(flatten({ tags: ['a', 'b'] }).get('tags')).toBe('a, b')
    expect(flatten({ source: 'x' }, { ignore: [] }).get('source')).toBe('x')
    expect(flatten({ tags: ['a, b'] }).get('tags')).toBe('["a, b"]')
    const twins = flatten({ moves: [{ name: 'A' }, { name: 'A' }, { name: 'B' }] })
    expect([...twins.keys()]).toEqual(['moves[0].name', 'moves[1].name', 'moves[B].name'])
  })

  test('diffs find added, removed and changed entities', () => {
    expect(diffEntity(v1.wardens[0], v2.wardens[0])).toEqual([
      { path: 'hp', before: '3', after: '4' },
      { path: 'moves[Ring].name', after: 'Ring' },
      { path: 'moves[Ring].text', after: 'Ring the bell.' }
    ])
    const diff = diffCollection('wardens', v1.wardens, v2.wardens)
    expect(diff.added).toEqual([{ slug: 'moth-warden', name: 'Moth Warden' }])
    expect(diff.removed).toEqual([{ slug: 'old-warden', name: 'Old Warden' }])
    expect(diff.changed.map(c => c.slug)).toEqual(['ash-warden'])
    const before = { edition: edition('1.0', '2025-01-01'), current: false, all: () => v1.wardens }
    const after = { edition: edition('2.0', '2026-01-01'), current: true, all: () => v2.wardens }
    expect(diffEditions(before, after, ['wardens'])).toHaveLength(1)
    expect(diffEditions(before, before, ['wardens'])).toEqual([])
    const named = diffCollection('x', [{ name: 'Bard', hp: 1 }], [{ name: 'Bard', hp: 2 }])
    expect(named.changed.map(c => c.slug)).toEqual(['bard'])
  })

  test('wordDiff merges runs', () => {
    expect(wordDiff('Ring the bell twice.', 'Ring the brass bell twice.')).toEqual([
      { op: '=', text: 'Ring the ' },
      { op: '+', text: 'brass ' },
      { op: '=', text: 'bell twice.' }
    ])
    expect(wordDiff('a b', 'a b c')).toEqual([
      { op: '=', text: 'a b' },
      { op: '+', text: ' c' }
    ])
    expect(wordDiff('Ring once.', 'Ring twice.')).toEqual([
      { op: '=', text: 'Ring ' },
      { op: '-', text: 'once.' },
      { op: '+', text: 'twice.' }
    ])
  })

  test('wordDiff reads a changed phrase as one removal and one addition', () => {
    expect(
      wordDiff('ring the bell when you find a coin', 'ring the bell when you spend a coin')
    ).toEqual([
      { op: '=', text: 'ring the bell when you ' },
      { op: '-', text: 'find' },
      { op: '+', text: 'spend' },
      { op: '=', text: ' a coin' }
    ])
    expect(wordDiff('pay gold twice', 'pay with silver twice')).toEqual([
      { op: '=', text: 'pay ' },
      { op: '-', text: 'gold ' },
      { op: '+', text: 'with silver ' },
      { op: '=', text: 'twice' }
    ])
    expect(wordDiff('take one or two', 'take three or four')).toEqual([
      { op: '=', text: 'take ' },
      { op: '-', text: 'one' },
      { op: '+', text: 'three' },
      { op: '=', text: ' or ' },
      { op: '-', text: 'two' },
      { op: '+', text: 'four' }
    ])
    // A line break, a space between two removals, or one at the start is unchanged text.
    expect(wordDiff('a\n\nb', 'c\n\nd')).toEqual([
      { op: '-', text: 'a' },
      { op: '+', text: 'c' },
      { op: '=', text: '\n\n' },
      { op: '-', text: 'b' },
      { op: '+', text: 'd' }
    ])
    expect(wordDiff('a b', ' ')).toEqual([
      { op: '-', text: 'a' },
      { op: '=', text: ' ' },
      { op: '-', text: 'b' }
    ])
    expect(wordDiff(' a b', ' c d')).toEqual([
      { op: '=', text: ' ' },
      { op: '-', text: 'a b' },
      { op: '+', text: 'c d' }
    ])
  })
})

describe('errata ledger', () => {
  const ledger = {
    about: 'Corrections to Lantern Hollow, in our words.',
    sources: [
      {
        id: 'e1',
        title: 'Errata 1',
        corrects: 'Core',
        date: '2025-03-01',
        url: 'https://x.test/1'
      },
      { id: 'e2', title: 'Errata 2', corrects: 'Core', date: '2026-03-01', url: 'https://x.test/2' }
    ],
    entries: [
      { errata: 'e1', collection: 'wardens', slug: 'ash-warden', status: 'in-srd', note: 'HP' },
      {
        errata: 'e2',
        collection: 'wardens',
        slug: 'ash-warden',
        status: 'not-in-srd',
        note: 'Bell'
      },
      { errata: 'e3', collection: 'wardens', slug: 'nobody', status: 'in-srd', note: 'Gone' }
    ]
  }
  test('parse, look up newest first, and find broken entries', () => {
    const parsed = parseErrataLedger(ledger)
    expect(errataFor(parsed, 'wardens', 'ash-warden').map(e => e.source.id)).toEqual(['e2', 'e1'])
    const exists = (_: string, slug: string): boolean => slug === 'ash-warden'
    expect(brokenErrata(parsed, exists)).toEqual([
      'e3 (no such errata source)',
      'e3 -> wardens/nobody'
    ])
  })
  test('a malformed ledger names every problem', () => {
    expect(errataLedgerProblems({ about: 1, sources: [{ id: 'Bad Id' }], entries: [{}] })).toEqual(
      expect.arrayContaining([
        'about is not a string',
        'sources[0].id is not a slug',
        'sources[0].date is not an ISO date',
        'entries[0].status is not in-srd or not-in-srd'
      ])
    )
    expect(() => parseErrataLedger(null)).toThrow('Bad errata ledger')
    const twice = { ...ledger, sources: [ledger.sources[0], ledger.sources[0]] }
    expect(errataLedgerProblems(twice)).toContain('sources[1].id "e1" is listed twice')
    const repeated = { ...ledger, entries: [ledger.entries[0], ledger.entries[0]] }
    expect(errataLedgerProblems(repeated)).toContain('entries[1] repeats an earlier entry')
  })
})
