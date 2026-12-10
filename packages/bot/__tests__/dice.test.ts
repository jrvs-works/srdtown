import { describe, expect, test } from 'bun:test'
import { DICE_LIMITS, notationProblem, rollDie, rollNotation } from '../src/index'

/** Always the top face. */
const high = (): number => 0.999999

describe('notationProblem', () => {
  test('accepts ordinary notation', () => {
    expect(notationProblem('2d8+3')).toBeNull()
    expect(notationProblem('4d6L')).toBeNull()
    expect(notationProblem('4d6Lx6')).toBeNull()
  })

  test('names what is wrong', () => {
    expect(notationProblem('fireball')).toContain('dice notation')
    expect(notationProblem(`${'1d6+'.repeat(10)}1`)).toContain('characters')
    expect(notationProblem('101d6')).toContain(`${DICE_LIMITS.dice} dice`)
    expect(notationProblem('1d1001')).toContain(`${DICE_LIMITS.sides} sides`)
    expect(notationProblem('1d6x11')).toContain('Repeat')
  })

  test('takes its own limits', () => {
    expect(notationProblem('3d6', { ...DICE_LIMITS, dice: 2 })).toContain('2 dice')
  })
})

describe('rollNotation', () => {
  test('rolls with RANDSUM and reports kept and dropped dice', () => {
    const result = rollNotation('4d6L', { randomFn: high })
    expect(result?.total).toBe(18)
    expect(result?.rolls).toEqual([[6, 6, 6]])
    expect(result?.dropped).toEqual([[6]])
    expect(result?.steps.length).toBeGreaterThan(0)
  })

  test('adds a flat modifier into the total', () => {
    expect(rollNotation('2d8+3', { randomFn: high })?.total).toBe(19)
  })

  test('is null for notation it refuses', () => {
    expect(rollNotation('101d6')).toBeNull()
    expect(rollNotation('fireball')).toBeNull()
  })
})

test('rollDie stays on the die', () => {
  expect(rollDie(20, high)).toBe(20)
  for (let i = 0; i < 50; i++) {
    const n = rollDie(12)
    expect(n).toBeGreaterThanOrEqual(1)
    expect(n).toBeLessThanOrEqual(12)
  }
})
