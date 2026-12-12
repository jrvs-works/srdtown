import { afterEach, describe, expect, test } from 'bun:test'
import type { LitElement } from 'lit'
import type { StDataTable } from '../src/data-table'
import { compareValues } from '../src/data-table'
import '../src/data-table'
import '../src/inbox-item'
import type { StMonth } from '../src/month'
import { monthWeeks } from '../src/month'
import '../src/month'
import '../src/status'

afterEach(() => {
  document.body.replaceChildren()
})

async function mount<E extends LitElement>(markup: string): Promise<E> {
  document.body.innerHTML = markup
  const element = document.body.firstElementChild as E
  await element.updateComplete
  return element
}

const shadow = (element: Element): ShadowRoot => {
  if (element.shadowRoot === null) throw new Error(`${element.tagName} has no shadow root`)
  return element.shadowRoot
}

describe('st-status', () => {
  test('is the site word after a dot that screen readers skip', async () => {
    const status = await mount('<st-status tone="danger">On hold</st-status>')
    expect(status.getAttribute('tone')).toBe('danger')
    expect(shadow(status).querySelector('[part="dot"]')?.getAttribute('aria-hidden')).toBe('true')
    expect(status.textContent).toBe('On hold')
  })

  test('defaults to the neutral tone', async () => {
    const status = await mount('<st-status>Played</st-status>')
    expect(status.getAttribute('tone')).toBe('neutral')
  })
})

describe('st-inbox-item', () => {
  test('lays out its heading, time, detail and actions', async () => {
    const item = await mount(
      '<st-inbox-item heading="Mira can\'t make Thursday" time="12 min ago" datetime="2026-12-12T05:23Z">' +
        '<st-status slot="status" tone="danger">On hold</st-status><span slot="source">The Hollow Crown</span>' +
        '4 in, 1 out.<button slot="actions">Call it off</button></st-inbox-item>'
    )
    const root = shadow(item)
    expect(root.querySelector('h3')?.textContent).toBe("Mira can't make Thursday")
    expect(root.querySelector('time')?.getAttribute('datetime')).toBe('2026-12-12T05:23Z')
    expect(root.querySelector('[part="detail"]')?.hasAttribute('hidden')).toBe(false)
    expect(root.querySelector('[part="actions"]')?.hasAttribute('hidden')).toBe(false)
  })

  test('hides the detail line and the actions when it has neither', async () => {
    const item = await mount('<st-inbox-item heading="Recap written"></st-inbox-item>')
    const root = shadow(item)
    expect(root.querySelector('[part="detail"]')?.hasAttribute('hidden')).toBe(true)
    expect(root.querySelector('[part="actions"]')?.hasAttribute('hidden')).toBe(true)
    expect(root.querySelector('time')).toBeNull()
  })
})

describe('st-data-table', () => {
  const markup =
    '<st-data-table><table><thead><tr><th data-sort="text">Table</th><th data-sort="date">Next</th><th data-sort="number">Attendance</th><th>Act</th></tr></thead>' +
    '<tbody>' +
    '<tr><td>Rustbelt</td><td data-value="2026-12-12">Today</td><td>88</td><td></td></tr>' +
    '<tr><td>Doskvol Nights</td><td data-value="2026-12-16">Tue 16 Dec</td><td>97</td><td></td></tr>' +
    '<tr><td>Ashfall</td><td></td><td>9</td><td></td></tr>' +
    '</tbody></table></st-data-table>'
  /** Mounts the table and lets its observer arm headers that were parsed after it connected. */
  const mountTable = async (): Promise<StDataTable> => {
    document.body.innerHTML = markup
    await new Promise(resolve => setTimeout(resolve, 0))
    return document.querySelector('st-data-table') as StDataTable
  }
  const names = (): string[] =>
    [...document.querySelectorAll('tbody tr')].map(
      row => row.querySelector('td')?.textContent ?? ''
    )

  test('keeps the table in the page and makes sortable headers buttons', async () => {
    const table = await mountTable()
    expect(table.shadowRoot).toBeNull()
    expect(table.getAttribute('role')).toBe('region')
    const headers = [...document.querySelectorAll('thead th')]
    expect(headers.map(th => th.querySelector('button') !== null)).toEqual([
      true,
      true,
      true,
      false
    ])
    expect(headers[0]?.getAttribute('aria-sort')).toBe('none')
    expect(headers[3]?.hasAttribute('aria-sort')).toBe(false)
  })

  test('sorts by a column, then the other way, marking the header', async () => {
    await mountTable()
    const button = document.querySelectorAll('thead th button')[0] as HTMLButtonElement
    button.click()
    expect(names()).toEqual(['Ashfall', 'Doskvol Nights', 'Rustbelt'])
    expect(document.querySelector('thead th')?.getAttribute('aria-sort')).toBe('ascending')
    button.click()
    expect(names()).toEqual(['Rustbelt', 'Doskvol Nights', 'Ashfall'])
    expect(document.querySelector('thead th')?.getAttribute('aria-sort')).toBe('descending')
  })

  test('sorts numbers as numbers and dates by data-value, empty cells last', async () => {
    const table = await mountTable()
    table.sort(2, 'ascending')
    expect(names()).toEqual(['Ashfall', 'Rustbelt', 'Doskvol Nights'])
    table.sort(1, 'descending')
    expect(names()).toEqual(['Doskvol Nights', 'Rustbelt', 'Ashfall'])
    const headers = [...document.querySelectorAll('thead th')]
    expect(headers.map(th => th.getAttribute('aria-sort'))).toEqual([
      'none',
      'descending',
      'none',
      null
    ])
  })

  test('compareValues reads each kind', () => {
    expect(compareValues('10', '9', 'number')).toBeGreaterThan(0)
    expect(compareValues('Session 10', 'Session 9', 'text')).toBeGreaterThan(0)
    expect(compareValues('2026-01-02', '2025-12-31', 'date')).toBeGreaterThan(0)
    expect(compareValues('', 'a', 'text')).toBeGreaterThan(0)
  })

  test('compareValues sorts a cell that is no number or date last, every time', () => {
    const cells = ['88', '—', '9', 'n/a', '', '12']
    const up = [...cells].sort((a, b) => compareValues(a, b, 'number'))
    expect(up.slice(0, 3)).toEqual(['9', '12', '88'])
    expect(compareValues('—', '9', 'number')).toBeGreaterThan(0)
    expect(compareValues('9', 'Today', 'date')).toBeLessThan(0)
    expect(compareValues('n/a', '—', 'number')).toBe(0)
  })
})

describe('st-month', () => {
  test('monthWeeks pads the month to whole weeks from the week start', () => {
    // December 2026 starts on a Tuesday.
    const monday = monthWeeks('2026-12', 1)
    expect(monday[0]?.slice(0, 2)).toEqual([null, { date: '2026-12-01', day: 1 }])
    expect(monday.every(week => week.length === 7)).toBe(true)
    expect(monday.flat().filter(cell => cell !== null).length).toBe(31)
    const sunday = monthWeeks('2026-12', 0)
    expect(sunday[0]?.[2]).toEqual({ date: '2026-12-01', day: 1 })
    expect(() => monthWeeks('2026-13')).toThrow(RangeError)
    expect(() => monthWeeks('December')).toThrow(RangeError)
  })

  test('gives each day a slot named by its date and marks today', async () => {
    const month = await mount<StMonth>(
      '<st-month month="2026-12" today="2026-12-12" locale="en-GB"><a slot="2026-12-18" href="/t/">The Hollow Crown</a></st-month>'
    )
    const root = shadow(month)
    expect(root.querySelector('caption')?.textContent).toBe('December 2026')
    expect(root.querySelectorAll('td[data-date]').length).toBe(31)
    expect(root.querySelector('td[aria-current="date"]')?.getAttribute('data-date')).toBe(
      '2026-12-12'
    )
    const slot = root.querySelector('slot[name="2026-12-18"]') as HTMLSlotElement
    expect(slot).not.toBeNull()
    expect(root.querySelectorAll('thead th').length).toBe(7)
    expect(root.querySelector('thead abbr')?.getAttribute('title')).toBe('Monday')
  })

  test('draws nothing for a month it cannot read, and no caption for an empty heading', async () => {
    const bad = await mount<StMonth>('<st-month month="soon"></st-month>')
    expect(shadow(bad).querySelector('table')).toBeNull()
    const thirteenth = await mount<StMonth>('<st-month month="2026-13"></st-month>')
    expect(shadow(thirteenth).querySelector('table')).toBeNull()
    const odd = await mount<StMonth>(
      '<st-month month="2026-12" week-start="sunday" locale="en-GB"></st-month>'
    )
    expect(shadow(odd).querySelector('thead abbr')?.getAttribute('title')).toBe('Monday')
    const bare = await mount<StMonth>('<st-month month="2026-12" heading=""></st-month>')
    expect(shadow(bare).querySelector('caption')).toBeNull()
  })
})
