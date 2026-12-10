// <st-tabs>: switches between its <st-tab-panel>s. It draws one tab per panel
// from the panel's `label`; arrow keys, Home and End move between tabs (the
// tablist pattern), and choosing one fires `st-change` with `{ index, label }`.
// The tabs are drawn in the browser; a server-rendered page shows the
// `selected` panel until then.
//
// The panels may sit anywhere inside it, not only as children. To put the tab
// row somewhere else inside it (in a page's header bar, beside other
// controls), place an <st-tab-list> there: the tabs draw in it instead of
// above the panels.
import { css, html } from 'lit'
import type {
  CSSResult,
  CSSResultGroup,
  PropertyDeclarations,
  PropertyValues,
  TemplateResult
} from 'lit'
import { StElement, define, emit, watchChildren } from './internal/element'
import { tokens } from './internal/styles'
import type { StTabList } from './tab-list'
import type { StTabPanel } from './tab-panel'
import './tab-panel'

export type StTabsChangeEvent = CustomEvent<{ readonly index: number; readonly label: string }>

/** The tab row's look, shared with <st-tab-list>. */
export const row: CSSResult = css`
      [role='tablist'] {
        display: flex;
        gap: var(--_space-1);
        overflow-x: auto;
        border-block-end: var(--_border) solid var(--_line);
        margin-block-end: var(--_space-4);
        scrollbar-width: thin;
      }
      [role='tab'] {
        flex: none;
        min-block-size: var(--_tap);
        padding: 0 var(--_space-4);
        border: 0;
        border-block-end: 3px solid transparent;
        background: none;
        color: var(--_ink-muted);
        font: 600 var(--_text-md) / 1.2 var(--_font-body);
        cursor: pointer;
      }
      [role='tab']:hover {
        color: var(--_ink);
      }
      [role='tab'][aria-selected='true'] {
        color: var(--_ink);
        border-block-end-color: var(--_brand);
      }
    `

/** The tab row: one tab per panel of `tabs`. */
export function tabRow(tabs: StTabs, label: string | undefined, host: StElement): TemplateResult {
  return html`<div
    role="tablist"
    part="tablist"
    aria-label=${label ?? 'Sections'}
    @keydown=${(event: KeyboardEvent) => tabs.key(event, host)}
  >
    ${tabs.panels.map(
      (panel, index) =>
        html`<button
          role="tab"
          part="tab"
          type="button"
          data-index=${index}
          aria-selected=${index === tabs.selected ? 'true' : 'false'}
          tabindex=${index === tabs.selected ? 0 : -1}
          @click=${() => tabs.select(index)}
        >${panel.label || panel.getAttribute('label')}</button>`
    )}
  </div>`
}

export class StTabs extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    row,
    css`
      :host {
        display: block;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    selected: { type: Number },
    label: { type: String },
    panels: { state: true }
  }

  /** The index of the panel that shows. */
  declare selected: number
  /** The tablist's accessible name. */
  declare label: string | undefined
  declare panels: readonly StTabPanel[]

  constructor() {
    super()
    this.selected = 0
    this.panels = []
  }

  #stop: (() => void) | undefined

  override connectedCallback(): void {
    super.connectedCallback()
    this.#stop = watchChildren(this, () => this.#collect())
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#stop?.()
  }

  /** The <st-tab-list> inside this element that draws its tabs, if there is one (read-only: the element keeps it). */
  list: StTabList | undefined

  /** Its own descendants of `name`, not those of an <st-tabs> inside it. */
  #own<T extends Element>(name: string): T[] {
    return [...this.querySelectorAll<T>(name)].filter(el => el.closest('st-tabs') === this)
  }

  #collect(): void {
    const list = this.#own<StTabList>('st-tab-list')[0]
    if (list !== this.list) {
      this.list = list
      this.requestUpdate()
    }
    const panels = this.#own<StTabPanel>('st-tab-panel')
    if (
      panels.length === this.panels.length &&
      panels.every((panel, i) => panel === this.panels[i])
    )
      return
    this.panels = panels
    const marked = this.panels.findIndex(panel => panel.hasAttribute('selected'))
    if (marked >= 0 && !this.hasAttribute('selected')) this.selected = marked
    this.#sync()
  }

  #sync(): void {
    this.panels.forEach((panel, index) => {
      panel.selected = index === this.selected
    })
  }

  protected override updated(changed: PropertyValues<this>): void {
    if (changed.has('selected')) this.#sync()
    this.list?.requestUpdate()
  }

  /** Shows panel `index` and fires `st-change`, as choosing its tab does. */
  select(index: number): void {
    const panel = this.panels[index]
    if (panel === undefined || index === this.selected) return
    this.selected = index
    emit(this, 'st-change', { index, label: panel.label })
  }

  /** Moves between tabs from the keyboard, in the tab row drawn by `host` (called by the row itself). */
  key(event: KeyboardEvent, host: StElement): void {
    const last = this.panels.length - 1
    const moves: Record<string, number> = {
      ArrowRight: this.selected >= last ? 0 : this.selected + 1,
      ArrowLeft: this.selected <= 0 ? last : this.selected - 1,
      Home: 0,
      End: last
    }
    const next = moves[event.key]
    if (next === undefined) return
    event.preventDefault()
    this.select(next)
    void this.updateComplete
      .then(() => host.updateComplete)
      .then(() => {
        host.renderRoot.querySelector<HTMLElement>(`[data-index="${next}"]`)?.focus()
      })
  }

  protected override render(): TemplateResult {
    // No panels yet (server-rendered, or before they are found): no empty row.
    const own = this.list === undefined && this.panels.length > 0
    return html`${own ? tabRow(this, this.label, this) : ''}<slot></slot>`
  }
}

define('st-tabs', StTabs)
