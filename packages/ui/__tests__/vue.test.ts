import { describe, expect, test } from 'bun:test'
import type { LitElement } from 'lit'
import { createApp, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { Citation } from '../src/vue/citation'
import { StatBlock } from '../src/vue/stat-block'

describe('Vue wrappers', () => {
  test('primitives become attributes, so server rendering writes them', async () => {
    const html = await renderToString(h(Citation, { book: 'SRD 2.0', page: 12 }))
    expect(html).toContain('<st-citation')
    expect(html).toContain('book="SRD 2.0"')
    expect(html).toContain('page="12"')
  })

  test('arrays are set as properties, and listeners fall through', async () => {
    const stats = [{ label: 'HP', value: 6 }]
    const seen: string[] = []
    const root = document.createElement('div')
    document.body.append(root)
    createApp({
      render: () => h(StatBlock, { stats, label: 'Core', 'onSt-ping': () => seen.push('ping') })
    }).mount(root)
    await nextTick()
    const element = root.querySelector('st-stat-block') as LitElement & {
      stats: unknown
      label: unknown
    }
    expect(element.stats).toEqual(stats)
    expect(element.label).toBe('Core')
    element.dispatchEvent(new CustomEvent('st-ping'))
    expect(seen).toEqual(['ping'])
    root.remove()
  })
})
