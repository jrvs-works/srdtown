/**
 * A bot's free-form dice (`2d8+3`, `4d6L`): rolled by @randsum/roller, with
 * caps so one command cannot ask for a million dice. A game's own rolls belong
 * in its @randsum/games spec, served by `gameCommand`.
 */
import type { RandomFn } from '@randsum/roller'
import { isDiceNotation, roll } from '@randsum/roller'

export interface DiceLimits {
  /** Dice in one group. */
  readonly dice: number
  /** Sides on one die. */
  readonly sides: number
  /** Characters of notation. */
  readonly length: number
  /** Times a repeat (`x6`) may run. */
  readonly repeat: number
}

export const DICE_LIMITS: DiceLimits = { dice: 100, sides: 1000, length: 40, repeat: 10 }

/** What was rolled. */
export interface DiceResult {
  readonly notation: string
  readonly total: number
  /** The dice kept, per group. */
  readonly rolls: number[][]
  /** The dice a modifier removed, per group (`4d6L` drops the lowest). */
  readonly dropped: number[][]
  /** RANDSUM's own words for the notation: "Roll 4 6-sided dice", "Drop lowest". */
  readonly steps: string[]
}

/** Why the notation can't be rolled, or null when it can. */
export function notationProblem(notation: string, limits: DiceLimits = DICE_LIMITS): string | null {
  if (notation.length > limits.length) return `Keep it under ${limits.length} characters.`
  if (!isDiceNotation(notation)) return 'That isn’t dice notation. Try `2d8+3` or `1d20`.'
  for (const m of notation.matchAll(/(\d*)[dD](\d+)/g)) {
    if (Number(m[1] || 1) > limits.dice) return `At most ${limits.dice} dice in a group.`
    if (Number(m[2]) > limits.sides) return `At most ${limits.sides} sides on a die.`
  }
  for (const m of notation.matchAll(/[xX](\d+)/g)) {
    if (Number(m[1]) > limits.repeat) return `Repeat at most ${limits.repeat} times.`
  }
  return null
}

export interface NotationRollOptions {
  readonly limits?: DiceLimits
  /** A seeded source for tests and sample replies. */
  readonly randomFn?: RandomFn
}

/** Roll dice notation, or null when {@link notationProblem} finds one or the roller refuses it. */
export function rollNotation(
  notation: string,
  options: NotationRollOptions = {}
): DiceResult | null {
  if (notationProblem(notation, options.limits) || !isDiceNotation(notation)) return null
  try {
    const result = options.randomFn
      ? roll(notation, { randomFn: options.randomFn })
      : roll(notation)
    return {
      notation,
      total: result.total,
      rolls: result.rolls.map(r => r.rolls),
      dropped: result.rolls.map(r => r.modifierLogs.flatMap(log => log.removed)),
      steps: result.rolls.flatMap(r => r.description)
    }
  } catch {
    return null
  }
}

/** One die with this many sides. */
export function rollDie(sides: number, randomFn?: RandomFn): number {
  return (randomFn ? roll({ sides }, { randomFn }) : roll({ sides })).total
}
