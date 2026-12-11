export type { Book, Edition, GameConfig, LicenceManifest, RulesRepo } from './config'
export { currentEdition, defineGame, GameConfigError, gameConfigProblems } from './config'
export type { EntityBase } from './entity'
export type { GameEntry, GameRegistry } from './registry'
export { createRegistry } from './registry'
export type { ParsedSegment, Visibility } from './share'
export {
  isVisibility,
  parseShareSegment,
  SHORT_ID_LENGTH,
  segmentNames,
  shareSegment,
  sharePath,
  shareSlug,
  VISIBILITIES,
  visibilityOf
} from './share'
export { entityPath, isSlug, SLUG_PATTERN, slugify } from './slug'
export type { Source } from './source'
export { formatCitation, isSource } from './source'
export type {
  CollectionDiff,
  DiffOptions,
  EditionData,
  EntityChange,
  EntityRef,
  ErrataEntry,
  ErrataLedger,
  ErrataSource,
  FieldChange,
  Snapshot,
  WordOp
} from './editions'
export {
  brokenErrata,
  diffCollection,
  diffEditions,
  diffEntity,
  editionPairs,
  errataFor,
  errataLedgerProblems,
  flatten,
  fromSnapshot,
  orderEditions,
  parseErrataLedger,
  snapshotOf,
  snapshotProblems,
  wordDiff
} from './editions'
export type {
  Dataset,
  Diagnostic,
  IdOptions,
  LinkRule,
  SlugOptions,
  StandardSchemaV1
} from './validate'
export {
  findBrokenLinks,
  findDuplicateIds,
  findDuplicateKeys,
  findSelfCitations,
  findSlugCollisions,
  formatDiagnostics,
  groupByCheck,
  selectChecks,
  validateCollections
} from './validate'
