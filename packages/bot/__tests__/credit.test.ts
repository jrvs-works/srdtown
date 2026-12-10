import { describe, expect, test } from 'bun:test'
import { JRVS_WORKS, ROLLS_BY_RANDSUM, familyCredit } from '../src/index'

describe('familyCredit', () => {
  test('credits RANDSUM and JRVS.works on a card that rolls', () => {
    expect(familyCredit()).toBe(
      'Rolls by [RANDSUM](https://randsum.dev) · [JRVS.works](https://jrvs.works)'
    )
  })

  test('credits JRVS.works alone on a card that rolls nothing', () => {
    expect(familyCredit({ dice: false })).toBe(JRVS_WORKS)
  })

  test('links each name to its site', () => {
    expect(ROLLS_BY_RANDSUM).toContain('(https://randsum.dev)')
    expect(JRVS_WORKS).toContain('(https://jrvs.works)')
  })
})
