import { describe, expect, test } from 'bun:test'
import { elementMarkup, renderElement, renderToString } from '../src/ssr'

describe('server rendering', () => {
  test('fills each element’s shadow root with declarative Shadow DOM', async () => {
    const out = await renderToString('<st-state kind="not-found"></st-state>')
    expect(out).toContain('shadowrootmode="open"')
    expect(out).toContain('Page not found')
  })

  test('renders nested elements: the footer’s stamp', async () => {
    const out = await renderToString('<st-footer><a href="/about/">About</a></st-footer>')
    expect(out).toContain('st-jrvs-works-stamp')
    expect(out).toContain('https://jrvs.works')
  })

  test('elementMarkup writes properties as attributes: kebab names, JSON for data, bare true, no false', () => {
    expect(
      elementMarkup('st-account-menu', {
        name: 'Say "hi"',
        signInHref: '/auth/discord',
        unavailable: false,
        open: true,
        stats: [{ label: 'HP', value: 6 }]
      })
    ).toBe(
      '<st-account-menu name="Say &quot;hi&quot;" sign-in-href="/auth/discord" open stats="[{&quot;label&quot;:&quot;HP&quot;,&quot;value&quot;:6}]"></st-account-menu>'
    )
  })

  test('renderElement does not render already-rendered content a second time', async () => {
    const card = await renderElement('st-entity-card', {
      name: 'Tinker',
      href: '/callings/tinker/'
    })
    const out = await renderElement('st-box', {}, card)
    expect(out.match(/shadowrootmode/g)?.length).toBe(2)
  })

  test('a tabs’ selected panel from the markup survives server rendering', async () => {
    const out = await renderElement(
      'st-tabs',
      {},
      '<st-tab-panel label="A">a</st-tab-panel><st-tab-panel label="B" selected>b</st-tab-panel>'
    )
    expect(out).not.toMatch(/<st-tabs[^>]*selected/)
  })

  test('a server-rendered footer shows its links', async () => {
    const out = await renderElement('st-footer', {}, '<a href="/about/">About</a>')
    expect(out).not.toMatch(/<nav[^>]*hidden/)
  })

  test('renderElement renders one element with its content', async () => {
    const out = await renderElement(
      'st-stat-block',
      { stats: [{ label: 'HP', value: 6 }] },
      '<p>More</p>'
    )
    expect(out).toContain('<dt part="stat-label"><!--lit-part-->HP<!--/lit-part--></dt>')
    expect(out).toContain('<p>More</p>')
  })
})
