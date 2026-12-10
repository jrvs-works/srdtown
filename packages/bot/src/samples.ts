/**
 * The replies a site's /bot page pictures, built by the bot's own builders
 * with fixed dice so the page holds still. A picture draws what a control
 * says, never what it calls: component ids and a menu's options are dropped.
 */
import type { RollView } from '@randsum/discord'
import { viewComponents } from '@randsum/discord'
import { renderGeneratedModule } from './generated'

/** A component as JSON, ready for a page to draw. */
export type PicturedComponent = { readonly [key: string]: unknown }

export interface SampleReply {
  /** The command as typed: `/game roll modifier: 2`. */
  readonly command: string
  readonly components: readonly PicturedComponent[]
}

/** Discord's select menu component types (string, user, role, mentionable, channel). */
const SELECT_MENUS = new Set([3, 5, 6, 7, 8])

function picture(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(picture)
  if (value === null || typeof value !== 'object') return value
  const record = value as Record<string, unknown>
  if (typeof record.type === 'number' && SELECT_MENUS.has(record.type)) {
    return {
      type: record.type,
      ...(record.placeholder === undefined ? {} : { placeholder: record.placeholder })
    }
  }
  const out: Record<string, unknown> = {}
  for (const [key, inner] of Object.entries(record)) {
    if (key !== 'custom_id') out[key] = picture(inner)
  }
  return out
}

/** A reply as a picture draws it. */
export function sampleReply(command: string, view: RollView): SampleReply {
  return {
    command,
    components: viewComponents(view).map(component => picture(component) as PicturedComponent)
  }
}

export interface SampleRepliesModuleOptions {
  readonly samples: Readonly<Record<string, SampleReply>>
  /** The script that writes the file. */
  readonly generator: string
  /** The command that regenerates it. */
  readonly regenerate: string
}

/** The committed module the /bot page imports: `DISCORD_SAMPLES`, keyed as given. */
export function renderSampleRepliesModule(options: SampleRepliesModuleOptions): string {
  return renderGeneratedModule({
    generator: options.generator,
    regenerate: options.regenerate,
    note: ['Replies built by the bot’s own builders, with fixed dice, for the /bot page.'],
    types: `export type SampleReply = {
  command: string
  components: readonly { readonly [key: string]: unknown }[]
}`,
    exports: [
      {
        name: 'DISCORD_SAMPLES',
        type: `{ ${Object.keys(options.samples)
          .map(key => `readonly ${JSON.stringify(key)}: SampleReply`)
          .join('; ')} }`,
        value: options.samples
      }
    ]
  })
}
