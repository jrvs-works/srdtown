/**
 * `@srdtown/api/node`: what a build under Node or Bun can do in one pass.
 * Never import it from Worker code.
 */

import { createHash } from 'node:crypto'

/** SHA-256 of a text, as hex, at once: for `datasetManifestWith`. */
export function sha256HexSync(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}
