// The family's credit line, the bots' counterpart to the sites' footer
// stamps: every JRVS.works bot ends its cards on it, in its own design, so
// the bots read as one family. Markdown, for a Text Display or a `footer`.

/** Rolls by RANDSUM, linking to randsum.dev: on every card that rolls dice. */
export const ROLLS_BY_RANDSUM = 'Rolls by [RANDSUM](https://randsum.dev)'

/** JRVS.works, linking to jrvs.works: on every card. */
export const JRVS_WORKS = '[JRVS.works](https://jrvs.works)'

/** What a credit line is for. */
export interface CreditOptions {
  /** The card shows a roll, so it credits RANDSUM too. Default true. */
  readonly dice?: boolean | undefined
}

/**
 * The credit line, without Discord's `-# ` subtext prefix (add it where the
 * line is its own Text Display): "Rolls by RANDSUM · JRVS.works", or
 * "JRVS.works" on a card that rolls nothing.
 */
export function familyCredit(options: CreditOptions = {}): string {
  return options.dice === false ? JRVS_WORKS : `${ROLLS_BY_RANDSUM} · ${JRVS_WORKS}`
}
