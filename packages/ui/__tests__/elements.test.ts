import { afterEach, describe, expect, test } from 'bun:test'
import type { LitElement } from 'lit'
import '../src/account-menu'
import '../src/box'
import '../src/button'
import '../src/citation'
import { confirmDialog } from '../src/confirm'
import type { StDialog } from '../src/dialog'
import '../src/dialog'
import type { StEntityCard } from '../src/entity-card'
import '../src/entity-card'
import type { StField } from '../src/field'
import '../src/field'
import '../src/footer'
import '../src/jrvs-works-stamp'
import '../src/note'
import '../src/offline-banner'
import type { StPopover } from '../src/popover'
import '../src/popover'
import '../src/prose'
import type { StTooltip } from '../src/tooltip'
import '../src/tooltip'
import type { StSearch } from '../src/search'
import { filterResults } from '../src/search'
import type { StSegmented } from '../src/segmented'
import '../src/segmented'
import '../src/stat-block'
import '../src/state'
import type { StSwitch } from '../src/switch'
import '../src/switch'
import type { StTabs } from '../src/tabs'
import '../src/tab-list'
import '../src/tabs'
import { toast } from '../src/toaster'

afterEach(() => {
  document.body.replaceChildren()
})

/** Mounts `markup`, waits for its first element to render, and returns it. */
async function mount<E extends LitElement>(markup: string): Promise<E> {
  document.body.innerHTML = markup
  const element = document.body.firstElementChild as E
  await element.updateComplete
  return element
}

const shadow = (element: Element): ShadowRoot => {
  if (element.shadowRoot === null) throw new Error(`${element.localName} has no shadow root`)
  return element.shadowRoot
}

const text = (element: Element): string =>
  (shadow(element).textContent ?? '').replace(/\s+/g, ' ').trim()

const nextEvent = <T extends Event>(target: EventTarget, type: string): Promise<T> =>
  new Promise(resolve =>
    target.addEventListener(type, event => resolve(event as T), { once: true })
  )

describe('layout', () => {
  test('st-box draws its label tab and slots its content', async () => {
    const box = await mount('<st-box label="Gear" tone="sunken" pad="2">Body</st-box>')
    expect(shadow(box).querySelector('[part="label"]')?.textContent).toBe('Gear')
    expect(shadow(box).querySelector('slot')).not.toBeNull()
    expect(box.getAttribute('tone')).toBe('sunken')
  })
})

describe('controls', () => {
  test('st-button renders a button, or a link with an href', async () => {
    const button = await mount('<st-button variant="primary">Save</st-button>')
    expect(shadow(button).querySelector('button')?.getAttribute('type')).toBe('button')
    const link = await mount('<st-button href="/callings/">Callings</st-button>')
    expect(shadow(link).querySelector('a')?.getAttribute('href')).toBe('/callings/')
  })

  test("a native st-button keeps the site's own button in the page and draws no second", async () => {
    const host = await mount(
      '<st-button native size="sm"><button type="submit">Save</button></st-button>'
    )
    expect(shadow(host).querySelector('button, a')).toBeNull()
    expect(shadow(host).querySelector('slot')).not.toBeNull()
    expect(host.querySelector('button')?.textContent).toBe('Save')
    expect(host.hasAttribute('native')).toBe(true)
  })

  test('button.css styles native buttons at zero specificity', async () => {
    const sheet = await Bun.file(new URL('../css/button.css', import.meta.url)).text()
    const selectors = sheet
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map(rule => rule.split('{')[0]?.trim() ?? '')
      .filter(Boolean)
      .flatMap(list => list.split(/,(?![^()]*\))/).map(selector => selector.trim()))
    expect(selectors.length).toBeGreaterThan(5)
    for (const selector of selectors) {
      expect(selector.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, '').replace(/[\s>]/g, '')).toBe(
        ''
      )
    }
  })

  test('st-button is a toggle only when toggle is set, and announces pressed', async () => {
    const plain = await mount('<st-button pressed>Save</st-button>')
    expect(shadow(plain).querySelector('button')?.hasAttribute('aria-pressed')).toBe(false)
    const off = await mount<LitElement & { pressed: boolean }>('<st-button toggle>Mine</st-button>')
    expect(shadow(off).querySelector('button')?.getAttribute('aria-pressed')).toBe('false')
    off.pressed = true
    await off.updateComplete
    expect(off.hasAttribute('pressed')).toBe(true)
    expect(shadow(off).querySelector('button')?.getAttribute('aria-pressed')).toBe('true')
  })

  test('a link-style st-button takes its own rel, or noopener for a new tab', async () => {
    const blank = await mount('<st-button href="/a/" target="_blank">A</st-button>')
    expect(shadow(blank).querySelector('a')?.getAttribute('rel')).toBe('noopener')
    const own = await mount(
      '<st-button href="/a/" target="_blank" rel="noopener noreferrer">A</st-button>'
    )
    expect(shadow(own).querySelector('a')?.getAttribute('rel')).toBe('noopener noreferrer')
    const added = await mount('<st-button href="/a/" target="_blank" rel="external">A</st-button>')
    expect(shadow(added).querySelector('a')?.getAttribute('rel')).toBe('external noopener')
  })

  test('a busy st-button stops presses from reaching listeners', async () => {
    const button = await mount('<st-button busy>Save</st-button>')
    let pressed = 0
    button.addEventListener('click', () => {
      pressed++
    })
    shadow(button).querySelector('button')?.click()
    expect(pressed).toBe(0)
    expect(shadow(button).querySelector('button')?.getAttribute('aria-busy')).toBe('true')
  })

  test('st-field wires its label, hint and error to the input and tracks the value', async () => {
    const field = await mount<StField>(
      '<st-field label="Name" hint="As on the sheet" required></st-field>'
    )
    const input = shadow(field).querySelector('input') as HTMLInputElement
    expect(shadow(field).querySelector('label')?.getAttribute('for')).toBe(input.id)
    expect(input.getAttribute('aria-describedby')).toBe('hint')
    input.value = 'Rook'
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    expect(field.value).toBe('Rook')
    field.error = 'Too short'
    await field.updateComplete
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(input.getAttribute('aria-describedby')).toBe('hint error')
    field.error = ''
    await field.updateComplete
    expect(input.classList.contains('invalid')).toBe(false)
    expect(field.hasAttribute('error')).toBe(false)
  })

  test('a fieldset disables a control without touching its own disabled', async () => {
    const button = await mount<
      LitElement & { disabled: boolean; formDisabledCallback(d: boolean): void }
    >('<st-button disabled>Save</st-button>')
    button.formDisabledCallback(true)
    button.formDisabledCallback(false)
    await button.updateComplete
    expect(button.disabled).toBe(true)
    expect(shadow(button).querySelector('button')?.disabled).toBe(true)
  })

  test('a busy link-style st-button is a button, so a press does not navigate', async () => {
    const button = await mount('<st-button href="/save/" busy>Save</st-button>')
    expect(shadow(button).querySelector('a')).toBeNull()
    expect(shadow(button).querySelector('button')).not.toBeNull()
  })

  test('st-switch flips and fires change', async () => {
    const toggle = await mount<StSwitch>('<st-switch>Dark mode</st-switch>')
    const changed = nextEvent(toggle, 'change')
    shadow(toggle).querySelector('button')?.click()
    await changed
    await toggle.updateComplete
    expect(toggle.checked).toBe(true)
    expect(shadow(toggle).querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe(
      'true'
    )
  })

  test('st-switch goes back when its change is cancelled', async () => {
    const toggle = await mount<StSwitch>('<st-switch>Share</st-switch>')
    const seen: Array<{ checked: boolean; cancelable: boolean }> = []
    toggle.addEventListener('change', event => {
      seen.push({ checked: toggle.checked, cancelable: event.cancelable })
      event.preventDefault()
    })
    shadow(toggle).querySelector('button')?.click()
    await toggle.updateComplete
    expect(seen).toEqual([{ checked: true, cancelable: true }])
    expect(toggle.checked).toBe(false)
    expect(shadow(toggle).querySelector('[role="switch"]')?.getAttribute('aria-checked')).toBe(
      'false'
    )
    expect(shadow(toggle).querySelector('[part="thumb"]')).not.toBeNull()
  })

  test('st-tooltip describes its content and opens its bubble in the top layer', async () => {
    const tooltip = await mount<StTooltip>(
      '<st-tooltip text="Legal at the start" delay="10"><button>Mule</button></st-tooltip>'
    )
    expect(tooltip.querySelector('button')?.getAttribute('aria-description')).toBe(
      'Legal at the start'
    )
    const tip = shadow(tooltip).querySelector<HTMLElement>('[part="tip"]')
    if (tip === null) throw new Error('no tip')
    expect(tip.getAttribute('popover')).toBe('manual')
    const calls: string[] = []
    tip.showPopover = () => calls.push('show')
    tip.hidePopover = () => calls.push('hide')
    tooltip.dispatchEvent(new Event('pointerenter'))
    expect(calls).toEqual([])
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(calls).toEqual(['show'])
    expect(tip.style.top).not.toBe('')
    tooltip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    tooltip.dispatchEvent(new Event('pointerleave'))
    expect(calls).toEqual(['show', 'hide'])
  })

  test('st-tabs builds tabs from its panels and moves with the arrow keys', async () => {
    const tabs = await mount<StTabs>(
      '<st-tabs><st-tab-panel label="One" selected>1</st-tab-panel><st-tab-panel label="Two">2</st-tab-panel></st-tabs>'
    )
    await new Promise(resolve => setTimeout(resolve, 0))
    await tabs.updateComplete
    const buttons = shadow(tabs).querySelectorAll('[role="tab"]')
    expect([...buttons].map(button => button.textContent)).toEqual(['One', 'Two'])
    const changed = nextEvent<CustomEvent<{ index: number }>>(tabs, 'st-change')
    shadow(tabs)
      .querySelector('[role="tablist"]')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect((await changed).detail.index).toBe(1)
    await tabs.updateComplete
    const panels = tabs.querySelectorAll('st-tab-panel')
    expect(panels[0]?.hasAttribute('selected')).toBe(false)
    expect(panels[1]?.hasAttribute('selected')).toBe(true)
  })

  test('st-tab-list draws the tab row where it sits, for panels anywhere inside', async () => {
    const tabs = await mount<StTabs>(
      '<st-tabs><header><st-tab-list label="View"></st-tab-list></header><section><st-tab-panel label="One" selected>1</st-tab-panel><st-tab-panel label="Two">2</st-tab-panel></section></st-tabs>'
    )
    await new Promise(resolve => setTimeout(resolve, 0))
    await tabs.updateComplete
    const list = tabs.querySelector('st-tab-list') as LitElement
    await list.updateComplete
    expect(shadow(tabs).querySelector('[role="tablist"]')).toBeNull()
    const row = shadow(list).querySelector('[role="tablist"]')
    expect(row?.getAttribute('aria-label')).toBe('View')
    const buttons = shadow(list).querySelectorAll<HTMLButtonElement>('[role="tab"]')
    expect([...buttons].map(button => button.textContent)).toEqual(['One', 'Two'])
    const changed = nextEvent<CustomEvent<{ index: number }>>(tabs, 'st-change')
    buttons[1]?.click()
    expect((await changed).detail.index).toBe(1)
    await tabs.updateComplete
    await list.updateComplete
    const panels = tabs.querySelectorAll('st-tab-panel')
    expect(panels[1]?.hasAttribute('selected')).toBe(true)
    expect(shadow(list).querySelectorAll('[role="tab"]')[1]?.getAttribute('aria-selected')).toBe(
      'true'
    )
  })

  test('an st-tabs inside a panel keeps its panels out of the outer row', async () => {
    const tabs = await mount<StTabs>(
      '<st-tabs><st-tab-panel label="Outer" selected><st-tabs><st-tab-panel label="Inner A" selected>a</st-tab-panel><st-tab-panel label="Inner B">b</st-tab-panel></st-tabs></st-tab-panel><st-tab-panel label="Other">o</st-tab-panel></st-tabs>'
    )
    await new Promise(resolve => setTimeout(resolve, 0))
    await tabs.updateComplete
    const labels = [...shadow(tabs).querySelectorAll('[role="tab"]')].map(tab => tab.textContent)
    expect(labels).toEqual(['Outer', 'Other'])
  })

  test('st-tab-panel upgrades inside an st-tabs that has not upgraded yet', async () => {
    // An Astro page loads each element's script on its own, so a panel can
    // upgrade first. Its parent is then a plain element with no requestUpdate.
    const tabs = await mount<StTabs>('<st-tabs><st-tab-panel label="One"></st-tab-panel></st-tabs>')
    const panel = tabs.querySelector('st-tab-panel') as LitElement & { label: string }
    await panel.updateComplete
    Object.defineProperty(tabs, 'requestUpdate', { value: undefined, configurable: true })
    try {
      panel.label = 'Two'
      await panel.updateComplete
      expect(panel.getAttribute('aria-label')).toBe('Two')
    } finally {
      Reflect.deleteProperty(tabs, 'requestUpdate')
    }
  })

  test('st-segmented picks with a press and with the arrow keys', async () => {
    const segmented = await mount<StSegmented>(
      `<st-segmented label="View" options='[{"value":"list","label":"List"},{"value":"cards","label":"Cards"}]'></st-segmented>`
    )
    const radios = shadow(segmented).querySelectorAll<HTMLElement>('[role="radio"]')
    expect(radios[0]?.getAttribute('aria-checked')).toBe('true')
    radios[1]?.click()
    expect(segmented.value).toBe('cards')
    shadow(segmented)
      .querySelector('[role="radiogroup"]')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(segmented.value).toBe('list')
  })
})

describe('overlays', () => {
  test('st-dialog closes with a reason', async () => {
    const dialog = await mount<StDialog>('<st-dialog heading="Rename" open>Body</st-dialog>')
    expect(shadow(dialog).querySelector('h2')?.textContent).toBe('Rename')
    const closed = nextEvent<CustomEvent<{ reason: string }>>(dialog, 'st-close')
    shadow(dialog).querySelector<HTMLButtonElement>('.close')?.click()
    expect((await closed).detail.reason).toBe('button')
    expect(dialog.open).toBe(false)
  })

  test('st-dialog follows a close the browser makes on its own', async () => {
    const dialog = await mount<StDialog>('<st-dialog heading="Rename" open>Body</st-dialog>')
    const closed = nextEvent<CustomEvent<{ reason: string }>>(dialog, 'st-close')
    const native = shadow(dialog).querySelector('dialog') as HTMLDialogElement
    native.close()
    if (native.open === false) native.dispatchEvent(new Event('close'))
    expect((await closed).detail.reason).toBe('escape')
    expect(dialog.open).toBe(false)
  })

  test('confirmDialog resolves to the answer and cleans up', async () => {
    const answer = confirmDialog({ heading: 'Delete it?', confirmLabel: 'Delete', danger: true })
    const element = document.querySelector('st-confirm') as LitElement
    await element.updateComplete
    const dialog = shadow(element).querySelector('st-dialog') as LitElement
    await dialog.updateComplete
    const buttons = [...shadow(element).querySelectorAll('st-button')]
    expect(buttons.map(button => button.textContent?.trim())).toEqual(['Cancel', 'Delete'])
    const confirm = buttons[1] as LitElement
    await confirm.updateComplete
    shadow(confirm).querySelector('button')?.click()
    expect(await answer).toBe(true)
    expect(document.querySelector('st-confirm')).toBeNull()
  })

  test('st-popover toggles, marks its trigger and closes on Escape', async () => {
    const popover = await mount<StPopover>(
      '<st-popover label="Filters"><button slot="trigger">Filter</button><p>Panel</p></st-popover>'
    )
    const trigger = popover.querySelector('button') as HTMLButtonElement
    trigger.click()
    await popover.updateComplete
    expect(popover.open).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    popover.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await popover.updateComplete
    expect(popover.open).toBe(false)
  })

  test('toast() adds a toaster and posts to it', async () => {
    const dismiss = toast('Copied', { tone: 'success', duration: 0 })
    const toaster = document.querySelector('st-toaster') as LitElement
    // A new toaster goes in empty and gets the message a moment later, so it is read out.
    await toaster.updateComplete
    expect(text(toaster)).not.toContain('Copied')
    await new Promise(resolve => setTimeout(resolve, 150))
    await toaster.updateComplete
    expect(text(toaster)).toContain('Copied')
    expect(shadow(toaster).querySelector('[role="status"]')).not.toBeNull()
    dismiss()
    await toaster.updateComplete
    expect(text(toaster)).not.toContain('Copied')
  })

  test('toasts posted before a new toaster settles show in call order', async () => {
    toast('First', { duration: 0 })
    toast('Second', { duration: 0 })
    const toaster = document.querySelector('st-toaster') as LitElement
    await new Promise(resolve => setTimeout(resolve, 150))
    await toaster.updateComplete
    expect(text(toaster).indexOf('First')).toBeLessThan(text(toaster).indexOf('Second'))
    expect(text(toaster).indexOf('First')).toBeGreaterThanOrEqual(0)
  })
})

describe('states and reference', () => {
  test('st-state has plain defaults per kind, and takes the site’s words', async () => {
    const missing = await mount('<st-state kind="not-found"></st-state>')
    expect(text(missing)).toContain('Page not found')
    const loading = await mount('<st-state kind="loading" heading="Fetching sheets"></st-state>')
    expect(text(loading)).toContain('Fetching sheets')
    expect(shadow(loading).querySelector('[role="status"]')).not.toBeNull()
  })

  test('st-citation prints the core citation format', async () => {
    const citation = await mount('<st-citation book="SRD 2.0" page="12"></st-citation>')
    expect(shadow(citation).querySelector('[aria-hidden="true"]')?.textContent).toBe('SRD 2.0 p.12')
    expect(text(citation)).toContain('Source: SRD 2.0, page 12')
  })

  test('st-citation with no page names the book alone, never a made-up page', async () => {
    const citation = await mount('<st-citation book="Core"></st-citation>')
    expect(shadow(citation).querySelector('[aria-hidden="true"]')?.textContent).toBe('Core')
  })

  test('st-stat-block draws a definition list', async () => {
    const block = await mount(
      `<st-stat-block stats='[{"label":"HP","value":6},{"label":"Range","value":"Close"}]'></st-stat-block>`
    )
    expect([...shadow(block).querySelectorAll('dt')].map(dt => dt.textContent)).toEqual([
      'HP',
      'Range'
    ])
    expect([...shadow(block).querySelectorAll('dd')].map(dd => dd.textContent)).toEqual([
      '6',
      'Close'
    ])
    // A site restyles each label and value through its parts.
    expect(shadow(block).querySelectorAll('[part="stat-label"]')).toHaveLength(2)
    expect(shadow(block).querySelectorAll('[part="stat-value"]')).toHaveLength(2)
  })

  test('st-entity-card is a link with no content, and expands with content', async () => {
    const link = await mount<StEntityCard>(
      '<st-entity-card name="Tinker" href="/callings/tinker/"></st-entity-card>'
    )
    expect(shadow(link).querySelector('a.head')?.getAttribute('href')).toBe('/callings/tinker/')

    const card = await mount<StEntityCard>(
      '<st-entity-card name="Tinker" kicker="Calling" href="/callings/tinker/"><p>Details</p></st-entity-card>'
    )
    await new Promise(resolve => setTimeout(resolve, 0))
    await card.updateComplete
    expect(card.expandable).toBe(true)
    const head = shadow(card).querySelector('button.head') as HTMLButtonElement
    expect(head.getAttribute('aria-expanded')).toBe('false')
    const toggled = nextEvent<CustomEvent<{ open: boolean }>>(card, 'st-toggle')
    head.click()
    expect((await toggled).detail.open).toBe(true)
    await card.updateComplete
    expect(shadow(card).querySelector('#body')?.hasAttribute('hidden')).toBe(false)
    expect(shadow(card).querySelector('.open-link')?.getAttribute('href')).toBe('/callings/tinker/')
  })

  test('st-entity-card with no content and no page is not a button', async () => {
    const card = await mount('<st-entity-card name="Tinker"></st-entity-card>')
    expect(shadow(card).querySelector('button')).toBeNull()
    expect(shadow(card).querySelector('a')).toBeNull()
  })

  test('a nested card opening does not reach its parent card’s st-toggle', async () => {
    const parent = await mount<StEntityCard>(
      '<st-entity-card name="Tinker" open><st-entity-card name="Gearwork"><p>More</p></st-entity-card></st-entity-card>'
    )
    const child = parent.querySelector('st-entity-card') as StEntityCard
    await child.updateComplete
    let heard = 0
    parent.addEventListener('st-toggle', () => {
      heard++
    })
    child.toggle(true)
    expect(child.open).toBe(true)
    expect(heard).toBe(0)
  })

  test('st-note defaults its heading by tone', async () => {
    const note = await mount('<st-note tone="errata">Changed in 2.1.</st-note>')
    expect(shadow(note).querySelector('strong')?.textContent).toBe('Errata')
  })
})

describe('search', () => {
  const results = [
    { id: 'tinker', label: 'Tinker', kicker: 'Calling', href: '/callings/tinker/' },
    { id: 'tide', label: 'Tide-caller', kicker: 'Calling' },
    { id: 'hound', label: 'Moss Hound', kicker: 'Creature' }
  ]

  test('filterResults matches every word, any case', () => {
    expect(filterResults(results, 'i').map(result => result.id)).toEqual(['tinker', 'tide'])
    expect(filterResults(results, 'MOSS h').map(result => result.id)).toEqual(['hound'])
    expect(filterResults(results, '  ')).toEqual([])
  })

  test('st-search with autoactive highlights the first suggestion, so Enter picks it', async () => {
    const search = await mount<StSearch>('<st-search autoactive></st-search>')
    const input = shadow(search).querySelector('input') as HTMLInputElement
    input.value = 'wiz'
    input.dispatchEvent(new Event('input'))
    await search.updateComplete
    expect(search.active).toBe(-1)
    search.results = [
      { id: 'a', label: 'Wizard', kicker: 'Class', href: '/classes/wizard/' },
      { id: 'b', label: 'Wizened', href: '/w/' }
    ]
    await search.updateComplete
    expect(search.active).toBe(0)
    expect(shadow(search).querySelector('[part~="active"]')?.id).toBe('result-0')
    expect(shadow(search).querySelector('[part="kicker"]')?.textContent).toBe('Class')
    const picked = nextEvent<CustomEvent<{ result: { id: string } }>>(search, 'st-select')
    search.addEventListener('st-select', event => event.preventDefault())
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect((await picked).detail.result.id).toBe('a')
  })

  test('st-search with autoactive and filter highlights as it narrows, and says none', async () => {
    const search = await mount<StSearch>('<st-search autoactive filter></st-search>')
    search.results = [
      { id: 'a', label: 'Wizard', href: '/a/' },
      { id: 'b', label: 'Ranger', href: '/b/' }
    ]
    await search.updateComplete
    const input = shadow(search).querySelector('input') as HTMLInputElement
    input.value = 'rang'
    input.dispatchEvent(new Event('input'))
    await search.updateComplete
    expect(search.active).toBe(0)
    expect(search.shown.map(result => result.id)).toEqual(['b'])
    input.value = 'zzz'
    input.dispatchEvent(new Event('input'))
    await search.updateComplete
    expect(shadow(search).querySelector('[part="none"]')).not.toBeNull()
  })

  test('typing fires st-search; arrows and Enter pick; cancelling stays put', async () => {
    const search = await mount<StSearch>('<st-search filter></st-search>')
    search.results = results
    const input = shadow(search).querySelector('input') as HTMLInputElement
    const searched = nextEvent<CustomEvent<{ query: string }>>(search, 'st-search')
    input.value = 'tide'
    input.dispatchEvent(new Event('input'))
    expect((await searched).detail.query).toBe('tide')
    await search.updateComplete
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(shadow(search).querySelectorAll('[role="option"]').length).toBe(1)

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    await search.updateComplete
    expect(input.getAttribute('aria-activedescendant')).toBe('result-0')
    search.addEventListener('st-select', event => event.preventDefault(), { once: true })
    const selected = nextEvent<CustomEvent<{ result: { id: string } }>>(search, 'st-select')
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect((await selected).detail.result.id).toBe('tide')
  })

  test('Enter does not pick from results that belong to an earlier query', async () => {
    const search = await mount<StSearch>('<st-search></st-search>')
    search.results = [results[0] as (typeof results)[number]]
    await search.updateComplete
    const input = shadow(search).querySelector('input') as HTMLInputElement
    let picked = 0
    search.addEventListener('st-select', event => {
      event.preventDefault()
      picked++
    })
    input.value = 'tins'
    input.dispatchEvent(new Event('input'))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(picked).toBe(0)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
    await search.updateComplete
    expect(input.hasAttribute('aria-activedescendant')).toBe(false)
    search.results = [{ id: 'tinsmith', label: 'Tinsmith' }]
    await search.updateComplete
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    expect(picked).toBe(1)
  })
})

describe('account, app and footer', () => {
  test('st-jrvs-works-stamp opens where its target says', async () => {
    const same = await mount('<st-jrvs-works-stamp></st-jrvs-works-stamp>')
    expect(shadow(same).querySelector('a')?.hasAttribute('target')).toBe(false)
    const away = await mount('<st-jrvs-works-stamp target="_blank"></st-jrvs-works-stamp>')
    const link = shadow(away).querySelector('a')
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener')
    const footer = await mount('<st-footer stamp-target="_blank"></st-footer>')
    const stamp = shadow(footer).querySelector('st-jrvs-works-stamp') as LitElement
    await stamp.updateComplete
    expect(shadow(stamp).querySelector('a')?.getAttribute('target')).toBe('_blank')
  })

  test('st-account-menu offers sign-in when signed out, and a menu when signed in', async () => {
    const out = await mount('<st-account-menu sign-in-href="/auth/discord"></st-account-menu>')
    expect(shadow(out).querySelector('a')?.getAttribute('href')).toBe('/auth/discord')
    const down = await mount('<st-account-menu unavailable></st-account-menu>')
    expect(text(down)).toBe('Sign-in unavailable')
    const signedIn = await mount<LitElement & { open: boolean }>(
      '<st-account-menu name="Rook"><a href="/me/">My sheets</a></st-account-menu>'
    )
    const button = shadow(signedIn).querySelector('button.control') as HTMLButtonElement
    expect(button.textContent).toContain('Rook')
    button.click()
    await signedIn.updateComplete
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(shadow(signedIn).querySelector('form')?.getAttribute('action')).toBe('/auth/sign-out')
  })

  test('st-account-menu takes its sign-in words from a slot, and a cancelled st-sign-out keeps the form', async () => {
    const out = await mount(
      '<st-account-menu><span slot="sign-in">Sign in <b>with Discord</b></span></st-account-menu>'
    )
    expect(shadow(out).querySelector('a slot[name="sign-in"]')).not.toBeNull()
    const signedIn = await mount<LitElement & { open: boolean }>(
      '<st-account-menu name="Rook" avatar="/a.png" open></st-account-menu>'
    )
    expect(shadow(signedIn).querySelector('[part="avatar"]')).not.toBeNull()
    expect(shadow(signedIn).querySelector('[part="name"]')?.textContent).toBe('Rook')
    signedIn.addEventListener('st-sign-out', event => event.preventDefault())
    const form = shadow(signedIn).querySelector('form') as HTMLFormElement
    const submit = new Event('submit', { cancelable: true })
    form.dispatchEvent(submit)
    expect(submit.defaultPrevented).toBe(true)
    await signedIn.updateComplete
    expect(signedIn.open).toBe(false)
  })

  test('st-offline-banner shows only while offline', async () => {
    const banner = await mount('<st-offline-banner></st-offline-banner>')
    expect(shadow(banner).querySelector('[role="status"]')?.hasAttribute('hidden')).toBe(
      navigator.onLine
    )
  })

  test('st-footer always carries the JRVS.works stamp, linking to jrvs.works', async () => {
    const footer = await mount('<st-footer><a href="/about/">About</a></st-footer>')
    const stamp = shadow(footer).querySelector('st-jrvs-works-stamp') as LitElement
    expect(stamp).not.toBeNull()
    await stamp.updateComplete
    const link = shadow(stamp).querySelector('a')
    expect(link?.getAttribute('href')).toBe('https://jrvs.works')
    expect(link?.getAttribute('aria-label')).toBe('JRVS.works')
    expect(shadow(stamp).querySelectorAll('path').length).toBeGreaterThan(0)
  })

  test('st-prose keeps its content in the page and adopts the prose sheet', async () => {
    document.body.innerHTML = '<st-prose><h2>Rules</h2><p>Text</p></st-prose>'
    const prose = document.querySelector('st-prose') as HTMLElement
    expect(prose.shadowRoot).toBeNull()
    expect(prose.querySelector('h2')?.textContent).toBe('Rules')
    expect(document.adoptedStyleSheets.length).toBeGreaterThan(0)
  })
})
