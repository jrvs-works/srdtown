# @srdtown/gates

One list of every check an SRD site runs. `bun run check`, pre-push and CI all read the same registry with a different profile, so no path skips a gate. Checks run in parallel and end in a pass/fail table; a failure prints the registry's fix above the check's own output.

```ts
// gates.config.ts under Bun; gates.config.mjs where Node runs it (Node before 22.18 can't read .ts)
import { defineGates } from '@srdtown/gates'

export default defineGates({
  profiles: ['full', 'fast', 'ci'],
  areas: ['code', 'docs'],
  checks: [
    {
      id: 'typecheck',
      guards: 'TypeScript across every workspace',
      fix: 'fix the type error',
      cmd: ['bun', 'run', 'typecheck'],
      areas: ['code'],
      profiles: ['full', 'fast', 'ci']
    }
  ]
})
```

```bash
srdtown-gates                       # the first profile
srdtown-gates --fast                # or --profile=<name>
srdtown-gates typecheck biome       # just these, whatever the profile
srdtown-gates --areas=docs --skip=audit --jobs=4
srdtown-gates --list
srdtown-gates hygiene               # the kit's own gates, below
```

## Library

- `defineGates`, `parseArgs`, `selectChecks`, `runChecks`, `runGates`, `formatFailure`, `formatTable`: the runner. A check marked `first` runs alone before the rest (it writes files others read); if it fails, the rest are skipped.
- `walk`: every file under a folder, never entering `node_modules` (or the folders you name). `listFiles`: files by extension, never entering `node_modules`, `dist`, `generated/` or dot-directories.
- `assertScanFloor`, `scanFloorProblem`: a scanning gate proves it scanned the tree it was written for, so a renamed folder can't leave it green having checked nothing.
- `RuleSet`, `evaluate`, `formatFailures`, `runRuleSets`, `isExempt`, `exemptionProblems`: rule sets where every rule must find nothing, and every exemption carries a written reason.

## Hygiene gates

- `noRulesText`: no file under `rules/` (where a site checks out the private rules text) is tracked by git.
- `botOnly`: sites reach Discord through `@srdtown/bot`, never `@randsum/discord` (no import, no dependency).

Runs under Node 20+ and Bun. MIT. Part of [SrdTown](https://srd.town).
