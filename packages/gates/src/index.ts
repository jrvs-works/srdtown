export type { CliOptions } from './cli'
export { CONFIG_FILES, configOrder, main } from './cli'
export type { BotOnlyOptions, NoRulesTextOptions } from './hygiene'
export { botOnly, noRulesText, trackedFiles } from './hygiene'
export type {
  CheckResult,
  CheckSpec,
  GatesConfig,
  RunGatesOptions,
  RunOptions
} from './registry'
export {
  defineGates,
  formatFailure,
  formatTable,
  GatesConfigError,
  gatesConfigProblems,
  parseArgs,
  runCheck,
  runChecks,
  runGates,
  selectChecks,
  UsageError
} from './registry'
export type {
  Exemption,
  Finding,
  Rule,
  RuleSet,
  RuleSetRunOptions,
  RuleVerdict,
  SetVerdict
} from './rules'
export {
  evaluate,
  exemptionProblems,
  formatFailures,
  isExempt,
  runRuleSets
} from './rules'
export {
  assertScanFloor,
  DEFAULT_SKIP,
  listFiles,
  ScanFloorError,
  scanFloorProblem,
  walk
} from './scan'
