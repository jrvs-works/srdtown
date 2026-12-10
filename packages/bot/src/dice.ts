/**
 * A bot's free-form dice (`2d8+3`, `4d6L`): rolled by @randsum/roller, with
 * caps so one command cannot ask for a million dice. A game's own rolls belong
 * in its @randsum/games spec, served by `gameCommand`.
 */
import type { RandomFn } from '@randsum/roller'
import { isDiceNotation, notationToOptions, roll } from '@randsum/roller'

export interface DiceLimits {
  /** Dice in one group. */
  readonly dice: number
  /** Sides on one die. */
  readonly sides: number
  /** Characters of notation. */
  readonly length: number
  /** Groups in one roll: `1d20+1d6` is two, `4d6Lx6` six. */
  readonly groups: number
}

export const DICE_LIMITS: DiceLimits = { dice: 100, sides: 1000, length: 40, groups: 10 }

/** What was rolled. */
export interface DiceResult {
  readonly notation: string
  readonly total: number
  /** The dice kept, per group. */
  readonly rolls: number[][]
  /** The dice a drop or keep threw away, per group (`4d6L` drops the lowest). */
  readonly dropped: number[][]
  /** RANDSUM's own words for the notation: "Roll 4 6-sided dice", "Drop lowest". */
  readonly steps: string[]
}

/** Modifiers that roll more dice while a die shows its top face. */
const EXPLODES = /explode|compound|penetrate/i

/** Modifiers whose removed dice were thrown away, not rerolled or replaced. */
const DISCARDS = new Set(['drop', 'keep'])

/**
 * Why the notation can't be rolled, or null when it can. Reads the roller's
 * own parse, so every die form (`d%`, `dF`, `g6`, `DD6`) is held to the caps.
 */
export function notationProblem(notation: string, limits: DiceLimits = DICE_LIMITS): string | null {
  const refused = 'That isn’t dice notation. Try `2d8+3` or `1d20`.'
  if (notation.length > limits.length) return `Keep it under ${limits.length} characters.`
  if (!isDiceNotation(notation)) return refused
  let groups: ReturnType<typeof notationToOptions>
  try {
    groups = notationToOptions(notation)
  } catch {
    return refused
  }
  if (groups.length > limits.groups) return `At most ${limits.groups} groups of dice.`
  for (const group of groups) {
    const quantity = group.quantity ?? 1
    const sides = group.sides
    if (quantity > limits.dice) return `At most ${limits.dice} dice in a group.`
    if (sides > limits.sides) return `At most ${limits.sides} sides on a die.`
    const explodes = Object.keys(group.modifiers ?? {}).some(name => EXPLODES.test(name))
    if (explodes && sides < 2) return 'A die needs at least 2 sides to explode.'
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
      dropped: result.rolls.map(r =>
        r.modifierLogs.filter(log => DISCARDS.has(log.modifier)).flatMap(log => log.removed)
      ),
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
