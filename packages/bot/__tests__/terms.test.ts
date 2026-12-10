import { describe, expect, test } from 'bun:test'
import { createTermFinder, type Term } from '../src/index'

// An invented game's glossary.
const glossary: Term<string>[] = [
  { name: 'Reactor', value: 'systems::reactor' },
  { name: 'Reactor Overload', value: 'tables::reactor-overload' },
  { name: 'Cover', value: 'rules::cover' },
  { name: 'Grav Hook', value: 'systems::grav-hook' },
  { name: 'Ox', value: 'chassis::ox' },
  { name: 'Hunter’s Mark', value: 'abilities::hunters-mark' },
  { name: 'Overload Table', value: 'tables::overload' },
  { name: 'Grav Hook', value: 'systems::duplicate' }
]

describe('createTermFinder', () => {
  const find = createTermFinder(() => glossary)
  const values = (text: string): string[] => find(text).map(t => t.value)

  test('longest name first, in the order the message names them', () => {
    expect(values('The Reactor Overload hit, then the Grav Hook')).toEqual([
      'tables::reactor-overload',
      'systems::grav-hook'
    ])
  })

  test('a one-word name needs its capital; a longer one matches in any case', () => {
    expect(values('take cover behind the reactor')).toEqual([])
    expect(values('take Cover; grab the grav hook')).toEqual(['rules::cover', 'systems::grav-hook'])
  })

  test('skips one-word names shorter than the minimum', () => {
    expect(values('the Ox charges')).toEqual([])
    expect(createTermFinder(() => glossary, { minLength: 2 })('the Ox charges')).toHaveLength(1)
  })

  test('reports the words as written, each term once, the first meaning of a name kept', () => {
    expect(find('GRAV HOOK and grav hook')).toEqual([
      { value: 'systems::grav-hook', matched: 'GRAV HOOK' }
    ])
  })

  test('a possessive finds its term', () => {
    expect(values("the Reactor's core")).toEqual(['systems::reactor'])
    expect(values("my grav hook's reach")).toEqual(['systems::grav-hook'])
    expect(values("the Ox's horns")).toEqual([])
  })

  test('a name never spans punctuation', () => {
    expect(values('Check the reactor. Overload it')).toEqual([])
    expect(values('grab the Grav\nHook')).toEqual([])
    expect(values('Check the Reactor, Overload Table next')).toEqual([
      'systems::reactor',
      'tables::overload'
    ])
  })

  test('straight and curly apostrophes are the same', () => {
    expect(values("cast hunter's mark")).toEqual(['abilities::hunters-mark'])
  })

  test('stops at the maximum', () => {
    const two = createTermFinder(() => glossary, { max: 2 })
    expect(two('Reactor, Cover, Grav Hook')).toHaveLength(2)
  })

  test('a lower-case one-word name matches as written', () => {
    const dice = [{ name: 'd6', value: 'dice::d6' }]
    expect(createTermFinder(() => dice, { minLength: 2 })('roll a d6').map(t => t.value)).toEqual([
      'dice::d6'
    ])
    const strict = createTermFinder(() => dice, { minLength: 2, matchCase: 'always' })
    expect(strict('roll a d6').map(t => t.value)).toEqual(['dice::d6'])
  })

  test('matchCase always holds every name to its capitals', () => {
    const strict = createTermFinder(() => glossary, { matchCase: 'always' })
    expect(strict('grab the grav hook').map(t => t.value)).toEqual([])
    expect(strict('grab the Grav Hook').map(t => t.value)).toEqual(['systems::grav-hook'])
  })

  test('builds its index once, on first use', () => {
    let builds = 0
    const lazy = createTermFinder(() => {
      builds++
      return glossary
    })
    expect(builds).toBe(0)
    lazy('Reactor')
    lazy('Cover')
    expect(builds).toBe(1)
  })
})
