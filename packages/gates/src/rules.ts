/** One place a rule is broken. */
export interface Finding {
  readonly file: string
  /** 1-based; 0 when the finding is about the whole file. */
  readonly line: number
  readonly detail: string
}

/** A law a rule set enforces. Every rule must find nothing. */
export interface Rule {
  /** Stable id, named by exemptions. */
  readonly id: string
  /** The law, cited back to whoever broke it. */
  readonly rule: string
  /** What to do instead. */
  readonly fix: string
}

/** A file fragment, the rules it waives there, and the written reason. */
export interface Exemption {
  readonly file: string
  readonly rules: readonly string[]
  readonly reason: string
}

/**
 * A group of rules over one scan. The engine owns the walk's defaults, exemptions and the verdict,
 * so no set keeps its own copy.
 */
export interface RuleSet {
  /** Stable id: the `--only=` value. */
  readonly id: string
  readonly label: string
  readonly rules: readonly Rule[]
  /**
   * Checks to run before the scan, such as scan floors: each returns a failure message or
   * undefined.
   */
  readonly preflight?: (root: string) => readonly (string | undefined)[]
  /** Every rule's findings, by rule id. Pure given `root`. */
  readonly scan: (root: string) => Readonly<Record<string, readonly Finding[]>>
  /** Where a genuinely correct case is declared, printed after a failure; absent: no exemptions. */
  readonly exemptionsLive?: string
}

/** A path is exempt from a rule when an entry's `file` fragment occurs in it. */
export function isExempt(exemptions: readonly Exemption[], path: string, ruleId: string): boolean {
  return exemptions.some(e => path.includes(e.file) && e.rules.includes(ruleId))
}

/** Exemptions with no reason, or naming a rule `rules` lacks: an exemption must say why. */
export function exemptionProblems(
  exemptions: readonly Exemption[],
  rules: readonly Rule[]
): string[] {
  const ids = new Set(rules.map(rule => rule.id))
  const problems: string[] = []
  for (const e of exemptions) {
    if (e.reason.trim() === '') problems.push(`${e.file}: exemption has no reason`)
    if (e.file.trim() === '') problems.push('an exemption names no file')
    for (const id of e.rules) if (!ids.has(id)) problems.push(`${e.file}: unknown rule "${id}"`)
  }
  return problems
}

export interface RuleVerdict {
  readonly rule: Rule
  readonly findings: readonly Finding[]
}

export interface SetVerdict {
  readonly set: RuleSet
  readonly rules: readonly RuleVerdict[]
  readonly ok: boolean
}

/** One set's findings as a verdict: any finding fails its rule. A result for no rule fails too. */
export function evaluate(
  set: RuleSet,
  results: Readonly<Record<string, readonly Finding[]>>
): SetVerdict {
  const known = new Set(set.rules.map(rule => rule.id))
  const stray = Object.keys(results).filter(id => !known.has(id))
  const rules: RuleVerdict[] = set.rules.map(rule => ({ rule, findings: results[rule.id] ?? [] }))
  for (const id of stray) {
    rules.push({
      rule: {
        id,
        rule: 'a scan reported a rule the set does not list',
        fix: `add "${id}" to the set`
      },
      findings: results[id] ?? []
    })
  }
  return { set, rules, ok: rules.every(r => r.findings.length === 0) }
}

/** The report for one set; empty when it passed. */
export function formatFailures(verdict: SetVerdict, limit = 25): string[] {
  const lines: string[] = []
  for (const r of verdict.rules) {
    if (r.findings.length === 0) continue
    lines.push(`── ${verdict.set.id}/${r.rule.id}: ${r.rule.rule}`)
    lines.push(`   must be zero, found ${r.findings.length}`)
    lines.push(`   fix: ${r.rule.fix}`, '')
    for (const f of r.findings.slice(0, limit)) {
      lines.push(`   ${f.file}${f.line > 0 ? `:${f.line}` : ''}  ${f.detail}`)
    }
    if (r.findings.length > limit) lines.push(`   … and ${r.findings.length - limit} more`)
    lines.push('')
  }
  if (!verdict.ok) {
    lines.push(
      verdict.set.exemptionsLive === undefined
        ? 'This law takes no exemptions: make the fix above.'
        : `A genuinely correct case needs an exemption, with its reason, in ${verdict.set.exemptionsLive}.`,
      ''
    )
  }
  return lines
}

/** Where `runRuleSets` prints. */
export interface RuleSetRunOptions {
  readonly root: string
  readonly log?: (line: string) => void
  readonly error?: (line: string) => void
}

/**
 * Runs the sets `--only=a,b` names (all by default): preflights first, then each scan. Prints a
 * line per passing set and the report of each failing one. Returns the exit code (2: usage).
 */
export function runRuleSets(
  sets: readonly RuleSet[],
  argv: readonly string[],
  options: RuleSetRunOptions
): number {
  const log = options.log ?? ((line: string) => process.stdout.write(`${line}\n`))
  const error = options.error ?? ((line: string) => process.stderr.write(`${line}\n`))
  const stray = argv.filter(arg => !arg.startsWith('--only='))
  if (stray.length > 0) {
    error(`✗ unknown argument(s): ${stray.join(' ')} (rule sets take only --only=a,b)`)
    return 2
  }
  const only = argv.find(arg => arg.startsWith('--only='))?.slice('--only='.length)
  const ids = only === undefined ? undefined : only.split(',').filter(Boolean)
  const unknown = (ids ?? []).filter(id => !sets.some(set => set.id === id))
  if (unknown.length > 0 || ids?.length === 0) {
    error(`✗ unknown rule set(s): ${unknown.join(', ') || '(none named)'}`)
    return 2
  }
  let ok = true
  for (const set of sets.filter(s => !ids || ids.includes(s.id))) {
    const blocked = (set.preflight?.(options.root) ?? []).filter(
      (p): p is string => p !== undefined
    )
    if (blocked.length > 0) {
      ok = false
      for (const line of blocked) error(line)
      continue
    }
    const verdict = evaluate(set, set.scan(options.root))
    if (verdict.ok) log(`✓ ${set.label}`)
    else {
      ok = false
      for (const line of formatFailures(verdict)) error(line)
    }
  }
  return ok ? 0 : 1
}
