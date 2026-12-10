import { describe, expect, test } from 'bun:test'
import {
  CUSTOM_ID_MAX,
  CustomIdError,
  customIds,
  joinFields,
  readFlag,
  readInt,
  splitFields
} from '../src/index'

describe('customIds', () => {
  const ids = customIds({ namespace: 'gx', actions: ['roll', 'post'], retired: ['peek'] })

  test('round-trips a press, colons in the payload included', () => {
    const id = ids.make('roll', 'Trap Table|42|p')
    expect(id).toBe('gx:roll:Trap Table|42|p')
    expect(ids.parse('gx:post:a:b:c')).toEqual({ kind: 'press', action: 'post', payload: 'a:b:c' })
  })

  test('an id over Discord’s cap is null, never truncated', () => {
    expect(ids.make('roll', 'x'.repeat(CUSTOM_ID_MAX))).toBeNull()
    const fits = 'x'.repeat(CUSTOM_ID_MAX - 'gx:roll:'.length)
    expect(ids.make('roll', fits)?.length).toBe(CUSTOM_ID_MAX)
  })

  test('a retired or unknown action reads as retired, another bot’s id as foreign', () => {
    expect(ids.parse('gx:peek:anything')).toEqual({ kind: 'retired', action: 'peek' })
    expect(ids.parse('gx:gone')).toEqual({ kind: 'retired', action: 'gone' })
    expect(ids.parse('other:roll:x')).toEqual({ kind: 'foreign' })
    expect(ids.parse('gx:')).toEqual({ kind: 'foreign' })
  })

  test('without a namespace, ids are bare and only listed actions are ours', () => {
    const bare = customIds({ actions: ['show'], retired: ['peek'] })
    expect(bare.make('show', 'key')).toBe('show:key')
    expect(bare.parse('show:a:b')).toEqual({ kind: 'press', action: 'show', payload: 'a:b' })
    expect(bare.parse('r:game roll:x=1')).toEqual({ kind: 'foreign' })
    expect(bare.parse('peek:1')).toEqual({ kind: 'retired', action: 'peek' })
    expect(bare.parse('nope:1')).toEqual({ kind: 'foreign' })
    expect(bare.parse('')).toEqual({ kind: 'foreign' })
  })

  test('refuses names it could not parse back', () => {
    expect(() => customIds({ actions: ['r'] })).toThrow(CustomIdError)
    expect(() => customIds({ namespace: 'r', actions: ['roll'] })).toThrow(CustomIdError)
    expect(() => customIds({ actions: ['a:b'] })).toThrow(CustomIdError)
    expect(() => customIds({ actions: ['roll'], retired: ['roll'] })).toThrow(CustomIdError)
  })
})

describe('fields', () => {
  test('join and split', () => {
    const payload = joinFields(['Trap Table', 7, true, false, null])
    expect(payload).toBe('Trap Table|7|1|0|-')
    const [name, n, on, off, none] = splitFields(payload)
    expect(name).toBe('Trap Table')
    expect(readInt(n)).toBe(7)
    expect(readFlag(on)).toBe(true)
    expect(readFlag(off)).toBe(false)
    expect(readInt(none)).toBeNull()
  })

  test('an empty payload has no fields, and a "-" string is refused', () => {
    expect(splitFields(joinFields([]))).toEqual([])
    expect(() => joinFields(['-'])).toThrow(CustomIdError)
    expect(() => joinFields([''])).toThrow(CustomIdError)
    expect(() => joinFields([1.5])).toThrow(CustomIdError)
    expect(() => joinFields([Number.NaN])).toThrow(CustomIdError)
  })

  test('a field holding the separator is refused', () => {
    expect(() => joinFields(['a|b'])).toThrow(CustomIdError)
    expect(joinFields(['a|b'], ':')).toBe('a|b')
  })

  test('readInt rejects malformed and out-of-range values', () => {
    expect(readInt('-3')).toBe(-3)
    expect(readInt(joinFields([1765400000000]))).toBe(1765400000000)
    expect(readInt('99999999999999999')).toBeNull()
    expect(readInt('3.5')).toBeNull()
    expect(readInt('1e3')).toBeNull()
    expect(readInt(undefined)).toBeNull()
    expect(readInt('21', { min: 1, max: 20 })).toBeNull()
    expect(readInt('0', { min: 1 })).toBeNull()
  })
})
