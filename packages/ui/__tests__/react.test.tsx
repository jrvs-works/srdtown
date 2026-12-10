import { afterEach, describe, expect, test } from 'bun:test'
import { act, cleanup, render } from '@testing-library/react'
import type { LitElement } from 'lit'
import { createRef } from 'react'
import { renderToString } from 'react-dom/server'
import { Box } from '../src/react/box'
import { EntityCard } from '../src/react/entity-card'
import { Footer } from '../src/react/footer'
import { Search } from '../src/react/search'
import { StatBlock } from '../src/react/stat-block'
import { Switch } from '../src/react/switch'

afterEach(cleanup)

describe('React wrappers', () => {
  test('primitives become attributes, so server rendering writes them', () => {
    const html = renderToString(
      <Box label="Gear" tone="sunken" pad={2} flush className="gear">
        Body
      </Box>
    )
    expect(html).toContain('<st-box')
    expect(html).toContain('label="Gear"')
    expect(html).toContain('tone="sunken"')
    expect(html).toContain('pad="2"')
    expect(html).toMatch(/flush(=""|\s|>)/)
    expect(html).toContain('class="gear"')
    expect(html).toContain('Body')
  })

  test('arrays and objects are set as properties', async () => {
    const stats = [{ label: 'HP', value: 6 }]
    const { container } = render(<StatBlock stats={stats} />)
    const element = container.querySelector('st-stat-block') as LitElement & { stats: unknown }
    expect(element.stats).toBe(stats)
    await element.updateComplete
    expect(element.shadowRoot?.querySelector('dd')?.textContent).toBe('6')
  })

  test('handlers listen for the element’s events', async () => {
    const queries: string[] = []
    const { container } = render(<Search onStSearch={event => queries.push(event.detail.query)} />)
    const element = container.querySelector('st-search') as LitElement
    await element.updateComplete
    const input = element.shadowRoot?.querySelector('input') as HTMLInputElement
    input.value = 'tinker'
    act(() => {
      input.dispatchEvent(new Event('input'))
    })
    expect(queries).toEqual(['tinker'])
  })

  test('a boolean turned off clears the attribute it set', async () => {
    const { container, rerender } = render(<Switch checked>Dark</Switch>)
    const element = container.querySelector('st-switch') as LitElement & { checked: boolean }
    expect(element.checked).toBe(true)
    rerender(<Switch checked={false}>Dark</Switch>)
    expect(element.checked).toBe(false)
    rerender(<Switch checked>Dark</Switch>)
    expect(element.checked).toBe(true)
  })

  test('a parent re-render does not undo what the element changed itself', async () => {
    const { container, rerender } = render(
      <EntityCard name="Tinker" open={false}>
        <p>More</p>
      </EntityCard>
    )
    const element = container.querySelector('st-entity-card') as LitElement & {
      open: boolean
      toggle(force?: boolean): void
    }
    await element.updateComplete
    await new Promise(resolve => setTimeout(resolve, 0))
    element.toggle(true)
    expect(element.open).toBe(true)
    rerender(
      <EntityCard name="Tinker" open={false}>
        <p>More</p>
      </EntityCard>
    )
    expect(element.open).toBe(true)
  })

  test('an object prop the caller stops passing is cleared', async () => {
    const stats = [{ label: 'HP', value: 6 }]
    const { container, rerender } = render(<StatBlock stats={stats} />)
    const element = container.querySelector('st-stat-block') as LitElement & { stats: unknown }
    expect(element.stats).toBe(stats)
    rerender(<StatBlock />)
    expect(element.stats).toBeUndefined()
    await element.updateComplete
    expect(element.shadowRoot?.querySelector('dd')).toBeNull()
  })

  test('a ref gets the element, for its methods', () => {
    const ref = createRef<HTMLElement>()
    const { container } = render(<Box ref={ref}>Body</Box>)
    expect(ref.current).toBe(container.querySelector('st-box'))
  })

  test('children with a slot reach the element’s named slots', () => {
    const { container } = render(
      <Footer>
        <a href="/about/">About</a>
        <span slot="stamps">Rolls</span>
      </Footer>
    )
    expect(container.querySelector('st-footer [slot="stamps"]')?.textContent).toBe('Rolls')
  })
})
