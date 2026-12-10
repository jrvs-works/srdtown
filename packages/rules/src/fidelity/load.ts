import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { BookSpec } from '../books'
import { pickLatest } from '../books'
import { LAYER_DIR } from '../extract'
import type { PageOptions } from '../pages'
import { readPages } from '../pages'
import type { BookSpecAnswers } from './library'
import { Library, prepareBook } from './library'
import { isEditionName } from './lock'

/** A book: which extract file it is, and which citations it answers for. */
export interface FidelityBookSpec extends BookSpec, BookSpecAnswers {
  /** The book may have no extract (a fallback); otherwise a missing one stops the run. */
  readonly optional?: boolean
}

/** How `loadLibrary` reads the extract. */
export interface LoadOptions extends PageOptions {
  /** Marks layout tokens alignment may skip (stamp letters, tech tags); by default none. */
  readonly isNoise?: (raw: string) => boolean
}

/**
 * Both layers of the latest extract of each book in `dir` (the flow layer at its top, the raw
 * layer in `raw/`), ready for `verifyProse`. Throws when a layer is missing. `editions` maps each book's id to the
 * file it was read from, for the lock.
 */
export function loadLibrary(
  dir: string,
  specs: readonly FidelityBookSpec[],
  options: LoadOptions = {}
): { library: Library; editions: Record<string, string> } {
  const files = readdirSync(dir).filter(file => file.endsWith('.txt'))
  const picked = pickLatest(specs, files)
  for (const spec of specs) {
    if (!spec.optional && !picked.has(spec)) {
      throw new Error(`No extract for ${spec.id} in ${dir}. Re-run the extractor.`)
    }
  }
  const pageOptions = options.dropLines ? { dropLines: options.dropLines } : {}
  const books = []
  const editions: Record<string, string> = {}
  for (const [spec, file] of picked) {
    const edition = file.replace(/\.txt$/, '')
    // The lock refuses an edition name it can't hold; say so now, before the slow part.
    if (!isEditionName(edition)) {
      throw new Error(`The extract ${file} for ${spec.id} is not a usable edition name.`)
    }
    editions[spec.id] = edition
    for (const [layer, sub] of Object.entries(LAYER_DIR)) {
      const path = join(dir, sub, file)
      // A missing layer would change verdicts and stamps without a word, so it stops the run.
      if (!existsSync(path)) {
        throw new Error(`No ${layer} layer for ${spec.id}: ${path}. Re-run the extractor.`)
      }
      const pages = readPages(path, pageOptions)
      books.push(prepareBook({ spec, layer, file, pages }, options.isNoise))
    }
  }
  return { library: new Library(books), editions }
}
