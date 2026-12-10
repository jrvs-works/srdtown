/**
 * Backup files: what a player exports from a site and imports again. A file
 * is an envelope naming its site and kind (`site.example/characters`), so a
 * campaign file is never read as characters, and its format version, so an
 * older build refuses a newer file instead of misreading it. An import also
 * takes a bare entry, or a bare array of them.
 */

/** Thrown with a message fit to show the person importing: the file is theirs to fix. */
export class ImportError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'ImportError'
  }
}

/** One exported file. */
export interface Backup<T> {
  /** `<site>/<kind>`: `site.example/characters`. */
  format: string
  version: number
  exportedAt: string
  /** The JSON Schema of one entry, where the site publishes one. */
  schema?: string
  /** The entries, under the kind's own name. */
  [kind: string]: T[] | string | number | undefined
}

export interface BackupFormatOptions<Kind extends string> {
  /** The site's host, which names its files: `site.example`. */
  site: string
  /** The kinds of file it writes: `characters`, `campaigns`. */
  kinds: readonly Kind[]
  /** The format version this build writes and reads up to. */
  version: number
  now?: (() => Date) | undefined
}

export interface BackupFormat<Kind extends string> {
  /** A file holding `items` of `kind`. */
  backupOf<T>(kind: Kind, items: readonly T[], schema?: string): Backup<T>
  /** The entries a parsed file holds for `kind`; throws an {@link ImportError} saying why not. */
  entriesOf(raw: unknown, kind: Kind): unknown[]
}

/** A site's backup files. */
export function backupFormat<const Kind extends string>(
  options: BackupFormatOptions<Kind>
): BackupFormat<Kind> {
  const prefix = `${options.site}/`
  const now = options.now ?? (() => new Date())
  return {
    backupOf<T>(kind: Kind, items: readonly T[], schema?: string): Backup<T> {
      return {
        format: `${prefix}${kind}`,
        version: options.version,
        exportedAt: now().toISOString(),
        ...(schema ? { schema } : {}),
        [kind]: [...items]
      }
    },
    entriesOf(raw, kind) {
      if (Array.isArray(raw)) return raw
      if (!raw || typeof raw !== 'object') throw new ImportError('This file holds no JSON object.')
      const file = raw as Record<string, unknown>
      // An envelope names `<site>/<kind>`; an entry's own `format` field does not make it one.
      if (typeof file.format !== 'string' || !file.format.includes('/')) return [raw]
      if (file.format !== `${prefix}${kind}`) {
        const theirs = file.format.startsWith(prefix) ? file.format.slice(prefix.length) : null
        throw new ImportError(
          theirs && (options.kinds as readonly string[]).includes(theirs)
            ? `This is a ${theirs} file, not ${kind}.`
            : `This file is not a ${options.site} ${kind} backup.`
        )
      }
      if (file.version !== undefined && !Number.isInteger(file.version))
        throw new ImportError('This file names no version this site can read.')
      if (typeof file.version === 'number' && file.version > options.version)
        throw new ImportError(
          'This file comes from a newer version of the site. Reload and try again.'
        )
      const entries = file[kind]
      if (!Array.isArray(entries)) throw new ImportError(`This file lists no ${kind}.`)
      return entries
    }
  }
}

/** A file's text as JSON; throws an {@link ImportError} for a PDF or anything else that is not JSON. */
export function parseBackupText(raw: string): unknown {
  // A byte order mark, as Windows editors save one.
  const text = raw.replace(/^\uFEFF/, '')
  if (text.startsWith('%PDF')) throw new ImportError('This is a PDF. Import takes JSON backups.')
  try {
    return JSON.parse(text)
  } catch (cause) {
    throw new ImportError('This file is not JSON.', { cause })
  }
}

/** A file name for an export, dated on the player's own calendar: `wren-the-bold-2026-12-07.json`. */
export function backupFileName(base: string, at: Date = new Date()): string {
  const stem =
    base
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48)
      .replace(/-$/, '') || 'export'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${stem}-${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}.json`
}
