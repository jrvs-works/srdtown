#!/usr/bin/env node
// `srdtown gates …` runs @srdtown/gates' srdtown-gates; `srdtown rules …` runs @srdtown/rules' srdtown-rules.
import { run } from './run.js'

const tools = { gates: '@srdtown/gates', rules: '@srdtown/rules' }
const [tool, ...rest] = process.argv.slice(2)
const block = tool !== undefined && Object.hasOwn(tools, tool) ? tools[tool] : undefined
if (block === undefined) {
  console.error(`Usage: srdtown <${Object.keys(tools).join('|')}> [arguments]`)
  process.exit(tool === undefined || tool === '--help' || tool === '-h' ? 0 : 1)
}
process.argv = [process.argv[0] ?? 'node', process.argv[1] ?? 'srdtown', ...rest]
await run(block)
