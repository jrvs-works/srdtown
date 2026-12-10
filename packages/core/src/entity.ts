import type { Source } from './source'

/** The fields every SRD entity has, whatever the game. */
export interface EntityBase {
  /** The only id links use. */
  readonly slug: string
  readonly name: string
  readonly source: Source
}
