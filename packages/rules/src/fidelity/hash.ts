import { createHash } from 'node:crypto'
import { collapseSpace, fold } from '../fold'

/** A data string's lock hash: 16 hex digits of SHA-256 over its folded, collapsed text. */
export function proseHash(text: string): string {
  return createHash('sha256')
    .update(collapseSpace(fold(text)))
    .digest('hex')
    .slice(0, 16)
}

/**
 * A lock entry's stamp: 12 hex digits of SHA-256 over the data's hash, the verdict and reason,
 * and the book passage the comparison read (`evidence`, '' when none was). Computing it needs the
 * books, so a hand-written entry cannot carry the stamp a re-verification recomputes. A gate with
 * no books checks only its format.
 */
export function fidelityStamp(
  text: string,
  verdict: string,
  reason: string | undefined,
  evidence: string
): string {
  return createHash('sha256')
    .update(`${proseHash(text)}\n${verdict} ${reason ?? ''}\n${collapseSpace(fold(evidence))}`)
    .digest('hex')
    .slice(0, 12)
}
