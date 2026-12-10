/**
 * A bot's slash command as its site's /bot page lists it, read from the
 * registered command itself, so the page cannot fall behind the bot.
 */
import { renderGeneratedModule } from './generated'

/** Discord's option types for a subcommand and a subcommand group. */
const SUBCOMMAND = 1
const SUBCOMMAND_GROUP = 2

/** The part of an application command's JSON the list reads. */
export interface CommandOptionJson {
  readonly type: number
  readonly name: string
  readonly description: string
  readonly required?: boolean
  readonly options?: readonly CommandOptionJson[]
}

export interface CommandJson {
  readonly name: string
  readonly description?: string
  readonly options?: readonly CommandOptionJson[]
}

export interface CommandListEntry {
  /**
   * The subcommand's path under the command: `roll`, or `<group> <leaf>` in a
   * group; `''` for a command with no subcommands.
   */
  readonly name: string
  readonly description: string
  readonly options: readonly { readonly name: string; readonly required: boolean }[]
  /** Whether it answers only for someone signed in to the site. */
  readonly needsAccount: boolean
}

export interface CommandListOptions {
  /** Whether a subcommand, by its path, needs a site account. Default: none do. */
  readonly needsAccount?: (path: string) => boolean
}

function entry(
  path: string,
  sub: CommandOptionJson,
  needsAccount: (path: string) => boolean
): CommandListEntry {
  return {
    name: path,
    description: sub.description,
    options: (sub.options ?? []).map(option => ({
      name: option.name,
      required: option.required === true
    })),
    needsAccount: needsAccount(path)
  }
}

/**
 * Every leaf subcommand, in registration order; a group's leaves under its
 * name. A command without subcommands is one entry, named `''`. Takes the
 * command's JSON or a builder (`toJSON()`).
 */
export function commandList(
  command: CommandJson | { toJSON(): CommandJson },
  options: CommandListOptions = {}
): CommandListEntry[] {
  const json = 'toJSON' in command ? command.toJSON() : command
  const needsAccount = options.needsAccount ?? (() => false)
  const subcommands = (json.options ?? []).filter(
    option => option.type === SUBCOMMAND || option.type === SUBCOMMAND_GROUP
  )
  if (subcommands.length === 0) {
    const own = {
      type: SUBCOMMAND,
      name: json.name,
      description: json.description ?? '',
      options: json.options ?? []
    }
    return [entry('', own, needsAccount)]
  }
  return (json.options ?? []).flatMap(option => {
    if (option.type === SUBCOMMAND) return [entry(option.name, option, needsAccount)]
    if (option.type === SUBCOMMAND_GROUP) {
      return (option.options ?? [])
        .filter(leaf => leaf.type === SUBCOMMAND)
        .map(leaf => entry(`${option.name} ${leaf.name}`, leaf, needsAccount))
    }
    return []
  })
}

export interface CommandListModuleOptions {
  readonly entries: readonly CommandListEntry[]
  /** The script that writes the file. */
  readonly generator: string
  /** The command that regenerates it. */
  readonly regenerate: string
  /** Extra constants the page reads (the command's name, a message menu's). */
  readonly constants?: Readonly<Record<string, string | number | boolean>>
}

/** The committed module the /bot page imports: `DISCORD_COMMANDS`, typed. */
export function renderCommandListModule(options: CommandListModuleOptions): string {
  return renderGeneratedModule({
    generator: options.generator,
    regenerate: options.regenerate,
    note: ['Every subcommand, read from the registered command, for the /bot page.'],
    types: `export type DiscordCommand = {
  name: string
  description: string
  options: readonly { name: string; required: boolean }[]
  needsAccount: boolean
}`,
    exports: [
      ...Object.entries(options.constants ?? {}).map(([name, value]) => ({ name, value })),
      { name: 'DISCORD_COMMANDS', type: 'readonly DiscordCommand[]', value: options.entries }
    ]
  })
}
