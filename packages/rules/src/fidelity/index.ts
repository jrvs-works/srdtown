export type { Fuzzy, Hunk, Op } from './align'
export { align, fuzzy, hunks, isNearCited, lev, nearestCited, tokensOf } from './align'
export type { Classified, ClassifyOptions } from './classify'
export { classifyFuzzy } from './classify'
export type { Anchor, CollectOptions, ProseItem } from './collect'
export { collectProse, defaultAnchorsOf } from './collect'
export type { LockGateOptions } from './gate'
export { runLockGate } from './gate'
export { fidelityStamp, proseHash } from './hash'
export type { Book, BookLayer, BookSpecAnswers, Tier } from './library'
export { Library, prepareBook, TIERS, viewOf } from './library'
export type { FidelityBookSpec, LoadOptions } from './load'
export { loadLibrary } from './load'
export type {
  LockDiff,
  LockEntry,
  LockFile,
  LockItem,
  LockOptions,
  RatchetCounts,
  Verdict
} from './lock'
export {
  AUTHORED_REASONS,
  BASE_REASONS,
  compareWithLock,
  DRIFT_REASONS,
  formatLockEntry,
  isEditionName,
  parseLockEntry,
  pruneLock,
  RATCHETED,
  REASON_PATTERN,
  ratchetProblems,
  readLockFile,
  serializeLock,
  VERBATIM_REASONS,
  VERDICTS,
  writeLockFile
} from './lock'
export type { Hit } from './search'
export { NEAR, search } from './search'
export type { FidelityResult, LockMismatch, Rewrite, VerifyOptions } from './verify'
export { lockFromResults, lockMismatches, verifyProse } from './verify'
