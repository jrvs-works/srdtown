import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  type BuildEnv,
  branchOf,
  deployPreview,
  nodeShell,
  onlyOn,
  previewName,
  previewOrigin,
  previewUrlOf,
  refuseOtherBuild,
  type Shell,
  secretNames,
  workersBuilds
} from '../src/workers-builds'

function fakeShell(reads: Record<string, string | null> = {}, files: Record<string, string> = {}) {
  const ran: { cmd: string; cwd: string | undefined; env: BuildEnv | undefined }[] = []
  const sh: Shell = {
    run(cmd, opts = {}) {
      ran.push({ cmd: cmd.join(' '), cwd: opts.cwd, env: opts.env })
      const out = opts.env?.WRANGLER_OUTPUT_FILE_PATH
      if (out && files.preview !== undefined) writeFileSync(out, files.preview)
    },
    read: cmd => reads[cmd.join(' ')] ?? null,
    file: path => readFileSync(path, 'utf8')
  }
  return { sh, ran }
}

describe('branch and refusals', () => {
  test('the branch comes from Workers Builds, else git', () => {
    const { sh } = fakeShell({ 'git rev-parse --abbrev-ref HEAD': 'feature\n' })
    expect(branchOf({ WORKERS_CI_BRANCH: 'main' }, sh)).toBe('main')
    expect(branchOf({}, sh)).toBe('feature')
  })

  test('onlyOn refuses a deploy off production and a Preview on it', () => {
    expect(() => onlyOn('feature', 'main', true, 'deploy')).toThrow(
      'deploy runs only on main (this is feature)'
    )
    expect(() => onlyOn('main', 'main', false, 'preview')).toThrow('preview runs never on main')
    expect(() => onlyOn('main', 'main', true, 'deploy')).not.toThrow()
  })

  test("refuseOtherBuild refuses another Worker's build, and allows none named", () => {
    expect(() =>
      refuseOtherBuild({ WRANGLER_CI_OVERRIDE_NAME: 'site' }, 'bot', 'deploy-bot')
    ).toThrow("deploy-bot belongs to the bot build, not site's")
    expect(() => refuseOtherBuild({}, 'bot', 'deploy-bot')).not.toThrow()
    expect(() => refuseOtherBuild({ WRANGLER_CI_OVERRIDE_NAME: 'bot' }, 'bot', 'x')).not.toThrow()
  })
})

describe('Previews', () => {
  test('a branch names a DNS label that leaves room for the Worker', () => {
    expect(previewName('claude/Fix_Thing--2', 'site')).toBe('claude-fix-thing-2')
    const long = previewName('a'.repeat(80), 'my-site')
    expect(long.length + '-my-site'.length).toBe(63)
    expect(() => previewName('///', 'site')).toThrow('names no Preview')
    expect(() => previewName('main', 'w'.repeat(62))).toThrow('leaves no room')
    expect(previewOrigin('x', 'site', 'me.workers.dev')).toBe('https://x-site.me.workers.dev')
  })

  test('secret names and the reported URL are read from wrangler output', () => {
    expect(secretNames('[{"name":"B"},{"name":"A"}]')).toEqual(['A', 'B'])
    const ndjson = `{"type":"wrangler-session"}\n{"type":"preview","preview_urls":[{"url":"https://x/"}]}\n`
    expect(previewUrlOf(ndjson)).toBe('https://x')
    expect(previewUrlOf('{"type":"preview","preview_urls":["https://y"]}')).toBe('https://y')
    expect(previewUrlOf('')).toBeNull()
  })

  test('a Preview missing a base secret is made again, and must answer at its origin', () => {
    const { sh, ran } = fakeShell(
      {
        'bunx wrangler preview secret list --name x --json': '[{"name":"A"}]',
        'bunx wrangler preview base-config secret list --json': '[{"name":"A"},{"name":"B"}]'
      },
      { preview: '{"type":"preview","preview_urls":["https://x-site.me.workers.dev/"]}' }
    )
    const url = deployPreview(sh, {
      name: 'x',
      commit: '0123456789abcdef',
      cwd: '/site',
      origin: 'https://x-site.me.workers.dev'
    })
    expect(url).toBe('https://x-site.me.workers.dev')
    expect(ran.map(r => r.cmd)).toEqual([
      'bunx wrangler preview delete --name x -y',
      'bunx wrangler preview --name x --message x@0123456789ab'
    ])
    const wrong = fakeShell(
      {},
      { preview: '{"type":"preview","preview_urls":["https://elsewhere"]}' }
    )
    expect(() =>
      deployPreview(wrong.sh, { name: 'x', commit: 'c', cwd: '/', origin: 'https://x' })
    ).toThrow('the Preview is at https://elsewhere, but its links were built for https://x')
    const none = fakeShell({}, { preview: '{"type":"wrangler-session"}' })
    expect(() =>
      deployPreview(none.sh, { name: 'x', commit: 'c', cwd: '/', origin: 'https://x' })
    ).toThrow('reported no Preview URL')
    const noBase = fakeShell({ 'bunx wrangler preview secret list --name x --json': '[]' })
    expect(() =>
      deployPreview(noBase.sh, { name: 'x', commit: 'c', cwd: '/', origin: 'https://x' })
    ).toThrow("could not list the base config's secrets")
  })
})

describe('workersBuilds', () => {
  test('runs the named command and reports failures as exit codes', () => {
    const { sh } = fakeShell()
    const seen: string[] = []
    const run = workersBuilds(
      {
        build: () => seen.push('build'),
        deploy: () => {
          throw new Error('nope')
        },
        odd: () => {
          throw 'no token'
        }
      },
      { script: 'bun tools/workers-builds.ts' }
    )
    expect(run(['build'], {}, sh)).toBe(0)
    expect(seen).toEqual(['build'])
    expect(run(['deploy'], {}, sh)).toBe(1)
    expect(run(['odd'], {}, sh)).toBe(1)
    expect(run(['toString'], {}, sh)).toBe(2)
    expect(run([], {}, sh)).toBe(2)
  })
})

test('nodeShell runs and reads real commands', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wb-'))
  writeFileSync(join(dir, 'f.txt'), 'hi')
  const sh = nodeShell(dir)
  expect(sh.read(['cat', 'f.txt'])).toBe('hi')
  expect(sh.read(['false'])).toBeNull()
  expect(sh.file(join(dir, 'f.txt'))).toBe('hi')
  expect(() => sh.run(['false'])).toThrow('false exited 1')
  expect(() => sh.run(['no-such-command-here'])).toThrow('could not run')
})
