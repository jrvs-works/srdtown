import { describe, expect, test } from 'bun:test'
import { defineGame } from '@srdtown/core'
import {
  apiInfo,
  COMPAT_VERSION,
  datasetManifest,
  datasetManifestWith,
  datasetPath,
  datasetUrls,
  INFO_PATH,
  infoResponse,
  isCompatible,
  jsonFile,
  jsonResponse,
  llmsTxt,
  parseApiInfo,
  readInfo,
  sha256Hex,
  withSchemaId
} from '../src'
import { sha256HexSync } from '../src/node'

/** An invented game: no real game text anywhere in these tests. */
const game = defineGame({
  id: 'lantern-hollow',
  name: 'Lantern Hollow',
  site: 'https://lantern.example',
  books: { 'SRD 1.0': { title: 'Lantern Hollow SRD', edition: '1.0', pages: 40 } },
  editions: [
    { version: '1.0', books: ['SRD 1.0'], date: '2026-01-01', errata: [] },
    { version: '1.1', books: ['SRD 1.0'], date: '2026-06-01', errata: [] }
  ],
  licence: {
    name: 'Example Licence',
    url: 'https://lantern.example/licence',
    attribution: 'Lantern Hollow is an invented game.',
    notices: [],
    text: 'verbatim',
    commercial: false,
    excluded: []
  },
  rules: { repo: 'example/lantern-rules', extracted: 'extracted' }
})

describe('/api/info.json', () => {
  test('a site describes itself from its game config', () => {
    const info = apiInfo({
      site: 'https://lantern.example/',
      name: 'Lantern',
      game,
      api: { version: 1, path: datasetPath(1) },
      release: 'abc123'
    })
    expect(info).toEqual({
      site: 'https://lantern.example',
      name: 'Lantern',
      status: 'ok',
      srdTown: { compat: COMPAT_VERSION },
      game: { id: 'lantern-hollow', name: 'Lantern Hollow' },
      editions: ['1.0', '1.1'],
      api: { version: 1, path: '/api/v1' },
      release: 'abc123'
    })
  })

  test('a product with no game says only what it is', () => {
    expect(apiInfo({ site: 'https://hub.example', name: 'Hub' })).toEqual({
      site: 'https://hub.example',
      name: 'Hub',
      status: 'ok',
      srdTown: { compat: COMPAT_VERSION }
    })
  })

  test('is served CORS-open and cached, and only to reads', async () => {
    const info = apiInfo({ site: 'https://hub.example', name: 'Hub' })
    const res = infoResponse(new Request(`https://hub.example${INFO_PATH}`), info)
    expect(res.headers.get('access-control-allow-origin')).toBe('*')
    expect(res.headers.get('cache-control')).toBe('public, max-age=60')
    expect(await res.json()).toEqual(info)
    const head = infoResponse(new Request('https://hub.example', { method: 'HEAD' }), info)
    expect(await head.text()).toBe('')
    expect(infoResponse(new Request('https://hub.example', { method: 'POST' }), info).status).toBe(
      405
    )
    expect(
      infoResponse(new Request('https://hub.example', { method: 'OPTIONS' }), info).status
    ).toBe(204)
  })

  test('parseApiInfo keeps what it knows and refuses what is not info', () => {
    const info = apiInfo({ site: 'https://lantern.example', name: 'Lantern', game })
    expect(parseApiInfo(JSON.parse(JSON.stringify({ ...info, extra: true })))).toEqual(info)
    expect(parseApiInfo({ site: 'x', name: 'y', status: 'ok' })).toBeNull()
    expect(parseApiInfo({ ...info, status: 'maintenance' })?.status).toBe('degraded')
    expect(parseApiInfo({ ...info, status: 3 })).toBeNull()
    expect(parseApiInfo('nope')).toBeNull()
  })

  test('compat: same major, at least our minor', () => {
    expect(isCompatible('1.0', '1.0')).toBe(true)
    expect(isCompatible('1.3', '1.2')).toBe(true)
    expect(isCompatible('1.1', '1.2')).toBe(true)
    expect(isCompatible('2.0', '1.0')).toBe(false)
    expect(isCompatible('one', '1.0')).toBe(false)
  })

  test('readInfo says whether another product can be used, and never throws', async () => {
    const serve = (body: unknown, status = 200) => ({
      fetch: async (url: string) => {
        expect(url).toBe('https://hub.example/api/info.json')
        return new Response(JSON.stringify(body), { status })
      }
    })
    const info = apiInfo({ site: 'https://hub.example', name: 'Hub' })
    expect(await readInfo('https://hub.example/', serve(info))).toEqual({ ok: true, info })
    expect(await readInfo('https://hub.example', serve(info, 503))).toEqual({
      ok: false,
      reason: 'unreachable'
    })
    expect(await readInfo('https://hub.example', serve({ hello: 1 }))).toEqual({
      ok: false,
      reason: 'malformed'
    })
    const future = { ...info, srdTown: { compat: '9.0' } }
    expect((await readInfo('https://hub.example', serve(future))).ok).toBe(false)
    const page = { fetch: async () => new Response('<!doctype html>', { status: 200 }) }
    expect(await readInfo('https://hub.example', page)).toEqual({ ok: false, reason: 'malformed' })
    const hangs = {
      fetch: (_: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        )
    }
    expect(await readInfo('https://hub.example', hangs, 10)).toEqual({
      ok: false,
      reason: 'unreachable'
    })
    const broken = {
      fetch: async () => {
        throw new Error('offline')
      }
    }
    expect(await readInfo('https://hub.example', broken)).toEqual({
      ok: false,
      reason: 'unreachable'
    })
  })
})

describe('the dataset API', () => {
  test('paths and URLs under a version', () => {
    expect(datasetPath(1)).toBe('/api/v1')
    expect(() => datasetPath(0)).toThrow()
    const urls = datasetUrls('https://lantern.example/', 2)
    expect(urls.index).toBe('https://lantern.example/api/v2/index.json')
    expect(urls.item('lanterns', 'brass-lantern')).toBe(
      'https://lantern.example/api/v2/lanterns/brass-lantern.json'
    )
    expect(() => urls.data('rules/core')).toThrow('not a slug')
    expect(datasetUrls('https://lantern.example', 1, '1.1').index).toBe(
      'https://lantern.example/api/v1/1.1/index.json'
    )
    expect(() => datasetUrls('https://lantern.example', 1, '../x')).toThrow()
  })

  test('the manifest lists each collection with its hash and URLs', async () => {
    const data = jsonFile([{ id: 'brass-lantern' }])
    const manifest = await datasetManifest({
      site: 'https://lantern.example',
      version: 1,
      name: 'Lantern dataset API',
      docs: 'https://lantern.example/api/',
      licence: { name: 'Example Licence', url: 'https://lantern.example/licence' },
      stability: 'Within v1 a change only adds.',
      collections: [
        { id: 'lanterns', name: 'Lanterns', description: 'Light', itemCount: 1, data },
        {
          id: 'wicks',
          name: 'Wicks',
          description: 'Rows',
          itemCount: 3,
          data: '[]',
          dataOnly: true
        }
      ]
    })
    expect(manifest.collections[0]).toEqual({
      id: 'lanterns',
      name: 'Lanterns',
      description: 'Light',
      itemCount: 1,
      sha256: await sha256Hex(data),
      data: 'https://lantern.example/api/v1/lanterns.json',
      schema: 'https://lantern.example/api/v1/lanterns.schema.json',
      item: 'https://lantern.example/api/v1/lanterns/{slug}.json'
    })
    expect(manifest.collections[1]).not.toHaveProperty('item')
    expect(manifest.licence).toEqual({
      name: 'Example Licence',
      url: 'https://lantern.example/licence'
    })
  })

  test('a collection listed twice is refused', async () => {
    const c = { id: 'a', name: 'A', description: '', itemCount: 0, data: '[]' }
    const input = { site: 'https://x.example', version: 1, name: '', docs: '', stability: '' }
    await expect(
      datasetManifest({ ...input, licence: { name: '', url: '' }, collections: [c, c] })
    ).rejects.toThrow('listed twice')
  })

  test('datasetManifestWith builds the same manifest in one pass', async () => {
    const input = {
      site: 'https://lantern.example',
      version: 1,
      name: 'Lantern dataset API',
      docs: 'https://lantern.example/api/',
      licence: { name: 'L', url: 'https://lantern.example/l', note: 'n' },
      stability: 'Adds only.',
      collections: [{ id: 'lanterns', name: 'Lanterns', description: '', itemCount: 0, data: '[]' }]
    }
    expect(datasetManifestWith(input, sha256HexSync)).toEqual(await datasetManifest(input))
    expect(() =>
      datasetManifestWith(
        { ...input, collections: [...input.collections, ...input.collections] },
        sha256HexSync
      )
    ).toThrow('listed twice')
  })

  test('root-relative URLs for an empty site', () => {
    expect(datasetUrls('', 1, 'latest').schema('lanterns')).toBe(
      '/api/v1/latest/lanterns.schema.json'
    )
  })

  test('jsonFile writes the shape a site already publishes', async () => {
    expect(jsonFile({ a: [1] })).toBe('{\n  "a": [\n    1\n  ]\n}\n')
    expect(jsonFile({ a: [1] }, { indent: 0, newline: false })).toBe('{"a":[1]}')
    expect(jsonFile({ a: 1 }, { newline: false })).toBe('{\n  "a": 1\n}')
    expect(() => jsonFile({}, { indent: Number.NaN })).toThrow(RangeError)
    expect(() => jsonFile({}, { indent: 11 })).toThrow(RangeError)
    expect(() => jsonFile(undefined)).toThrow(TypeError)
    const res = jsonResponse({ a: 1 })
    expect(res.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(res.headers.get('access-control-allow-origin')).toBe('*')
    expect(await res.text()).toBe('{\n  "a": 1\n}\n')
  })

  test('sha256HexSync matches sha256Hex', async () => {
    expect(sha256HexSync('lantern')).toBe(await sha256Hex('lantern'))
  })

  test('sha256Hex', async () => {
    expect(await sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    )
  })

  test('withSchemaId rewrites only the $id, byte for byte elsewhere', () => {
    const schema = '{\n  "$id": "https://old.example/x.json",\n  "type": "object"\n}\n'
    expect(withSchemaId(schema, 'https://lantern.example/api/v1/x.schema.json')).toBe(
      '{\n  "$id": "https://lantern.example/api/v1/x.schema.json",\n  "type": "object"\n}\n'
    )
    expect(() => withSchemaId('{"type":"object"}', 'https://x')).toThrow('no top-level $id')
    expect(withSchemaId('{"$id":"a"}', '$&$1')).toBe('{"$id":"$&$1"}')
    expect(() =>
      withSchemaId('{"$defs":{"x":{"$id":"inner"}},"type":"object"}', 'https://x')
    ).toThrow('no top-level $id')
    expect(withSchemaId('{"$defs":{"x":{"$id":"inner"}},"$id":"root"}', 'u')).toBe(
      '{"$defs":{"x":{"$id":"inner"}},"$id":"u"}'
    )
    expect(withSchemaId('{"d":"a\\"$id\\": b","$id":"root"}', 'u')).toBe(
      '{"d":"a\\"$id\\": b","$id":"u"}'
    )
  })
})

test('llms.txt in the llmstxt.org shape', () => {
  expect(
    llmsTxt({
      title: 'Lantern',
      summary: 'An invented\ngame site.',
      text: ['Read the SRD here.'],
      sections: [
        {
          heading: 'Collections',
          links: [
            { title: 'Lanterns', url: 'https://lantern.example/lanterns/', note: 'Light' },
            { title: 'Wicks', url: 'https://lantern.example/wicks/' }
          ]
        },
        { heading: 'API', text: 'JSON at /api/v1/.' }
      ]
    })
  ).toBe(`# Lantern

> An invented game site.

Read the SRD here.

## Collections

- [Lanterns](https://lantern.example/lanterns/): Light
- [Wicks](https://lantern.example/wicks/)

## API

JSON at /api/v1/.
`)
})

test('llms.txt escapes what would break a link', () => {
  expect(
    llmsTxt({
      title: 'T',
      summary: 'S',
      sections: [
        { heading: 'H', links: [{ title: 'Tables [d6]', url: 'https://x.example/t_(d6)/ a' }] }
      ]
    })
  ).toContain('- [Tables \\[d6\\]](https://x.example/t_%28d6%29/%20a)')
})
