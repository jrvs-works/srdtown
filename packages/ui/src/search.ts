// <st-search>: a search box that suggests as you type (the combobox
// pattern). Each keystroke fires `st-search` with `{ query }`, so the site can
// look up results (from its search index) and set `results`; with `filter`
// the element narrows the `results` it already has by itself. Arrow keys move
// through suggestions, Enter picks one: that fires `st-select` with
// `{ result }` and, unless a listener cancels it, goes to the result's `href`.
// `variant="hero"` is the big landing-page box. With `autoactive` the first
// suggestion is highlighted as soon as there is one, so Enter goes there (a
// command palette). Parts: input, results, result (the highlighted one is
// also `active`), kicker, none.
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, PropertyValues, TemplateResult } from 'lit'
import { StElement, define, emit } from './internal/element'
import { tokens } from './internal/styles'

/** One suggestion. */
export interface SearchResult {
  readonly id: string
  readonly label: string
  /** What it is: "Calling", "Creature". */
  readonly kicker?: string
  /** Where picking it goes. */
  readonly href?: string
}

export type StSearchEvent = CustomEvent<{ readonly query: string }>
export type StSelectEvent = CustomEvent<{ readonly result: SearchResult }>

/** The results whose label contains every word of `query`, case-insensitively. */
export function filterResults(
  results: readonly SearchResult[],
  query: string
): readonly SearchResult[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  return results.filter(result => {
    const label = result.label.toLowerCase()
    return words.every(word => label.includes(word))
  })
}

export class StSearch extends StElement {
  static override shadowRootOptions: ShadowRootInit = { mode: 'open', delegatesFocus: true }

  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        position: relative;
        display: block;
      }
      input {
        inline-size: 100%;
        min-block-size: var(--_tap);
        padding: var(--_space-2) var(--_space-3);
        border: var(--_border) solid var(--_line-strong);
        border-radius: var(--_radius);
        background: var(--_raised);
        color: var(--_ink);
        font: var(--_text-md) / 1.3 var(--_font-body);
      }
      :host([variant='hero']) input {
        min-block-size: 3.5rem;
        padding-inline: var(--_space-4);
        border-width: 2px;
        border-radius: var(--_radius-lg);
        font-size: var(--_text-lg);
      }
      input:focus-visible {
        outline: 2px solid var(--_focus);
        outline-offset: 0;
      }
      [role='listbox'] {
        position: absolute;
        inset-inline: 0;
        inset-block-start: calc(100% + var(--_space-1));
        z-index: 30;
        max-block-size: min(24rem, 60dvh);
        margin: 0;
        padding: var(--_space-1);
        overflow: auto;
        list-style: none;
        border: var(--_border) solid var(--_line);
        border-radius: var(--_radius-lg);
        background: var(--_raised);
        box-shadow: var(--_shadow);
      }
      [role='listbox'][hidden] {
        display: none;
      }
      [role='option'] {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: var(--_space-3);
        min-block-size: var(--_tap);
        padding: var(--_space-2) var(--_space-3);
        border-radius: var(--_radius);
        cursor: pointer;
      }
      [role='option'][aria-selected='true'] {
        background: var(--_sunken);
        outline: 2px solid var(--_focus);
        outline-offset: -2px;
      }
      .kicker {
        font-size: var(--_text-sm);
        color: var(--_ink-subtle);
      }
      .none {
        padding: var(--_space-3);
        color: var(--_ink-subtle);
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    label: { type: String },
    placeholder: { type: String },
    query: { type: String },
    // Every assignment counts, even of the same array: it answers the latest query.
    results: { type: Array, hasChanged: () => true },
    filter: { type: Boolean },
    autoactive: { type: Boolean },
    variant: { type: String, reflect: true },
    emptyLabel: { type: String, attribute: 'empty-label' },
    active: { state: true },
    expanded: { state: true }
  }

  /** The box's accessible name. Defaults to "Search". */
  declare label: string
  declare placeholder: string | undefined
  /** What is typed. */
  declare query: string
  /** The suggestions; as an attribute, JSON. */
  declare results: readonly SearchResult[]
  /** Narrow `results` by the query here, instead of waiting for the site to. */
  declare filter: boolean
  /** `inline` (the default) or `hero`. */
  declare variant: 'inline' | 'hero'
  /** Said when a query has no results. Defaults to "No matches". */
  declare emptyLabel: string
  /** Highlight the first suggestion as soon as there is one, so Enter picks it. */
  declare autoactive: boolean
  declare active: number
  declare expanded: boolean

  constructor() {
    super()
    this.label = 'Search'
    this.query = ''
    this.results = []
    this.filter = false
    this.autoactive = false
    this.variant = 'inline'
    this.emptyLabel = 'No matches'
    this.active = -1
    this.expanded = false
  }

  /** What the list shows now. */
  get shown(): readonly SearchResult[] {
    const results = this.results ?? []
    return this.filter ? filterResults(results, this.query) : results
  }

  /**
   * True from a keystroke until the site sets `results` again: the list is
   * for an older query, so Enter must not pick from it. Never stale with
   * `filter`, which narrows the list on every keystroke itself.
   */
  #stale = false

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('results')) {
      // A new list: nothing in it is highlighted yet, or its first with `autoactive`.
      this.#stale = false
      this.active = -1
    }
    // A query set by the page, not typed, leaves the list for an older one.
    if (changed.has('query') && !changed.has('results') && !this.filter) this.#stale = true
    if (
      this.autoactive &&
      (changed.has('results') || changed.has('query') || changed.has('autoactive')) &&
      !this.#stale &&
      this.active < 0 &&
      this.shown.length > 0
    ) {
      this.active = 0
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    // Arrowing past the fold brings the highlighted suggestion with it, inside
    // the list only: the page never moves under the reader's typing.
    if (changed.has('active') && this.active >= 0) {
      const list = this.renderRoot.querySelector<HTMLElement>('[role="listbox"]')
      const row = this.renderRoot.querySelector<HTMLElement>(`#result-${this.active}`)
      if (list !== null && row !== null) {
        const top = row.offsetTop
        const bottom = top + row.offsetHeight
        if (top < list.scrollTop) list.scrollTop = top
        else if (bottom > list.scrollTop + list.clientHeight) {
          list.scrollTop = bottom - list.clientHeight
        }
      }
    }
  }

  /** Whether the list is on screen, as `render` decides it. */
  get #open(): boolean {
    return this.expanded && this.query.trim() !== ''
  }

  #input(event: Event): void {
    this.query = (event.target as HTMLInputElement).value
    if (!this.filter) this.#stale = true
    this.active = -1
    this.expanded = this.query.trim() !== ''
    emit(this, 'st-search', { query: this.query })
  }

  /** Picks `result`: fires `st-select`, then follows its `href` unless a listener cancelled. */
  pick(result: SearchResult): void {
    this.expanded = false
    const go = emit(this, 'st-select', { result }, true)
    if (go && result.href !== undefined) location.assign(result.href)
  }

  #key(event: KeyboardEvent): void {
    const shown = this.shown
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (shown.length === 0 || this.#stale || this.query.trim() === '') return
      // Reopening a closed list shows the highlighted suggestion before moving on.
      if (!this.expanded && this.active >= 0) {
        this.expanded = true
        return
      }
      this.expanded = true
      const step = event.key === 'ArrowDown' ? 1 : -1
      this.active = (this.active + step + shown.length) % shown.length
    } else if (event.key === 'Enter') {
      if (!this.#open || this.#stale) return
      const chosen = shown[this.active] ?? (shown.length === 1 ? shown[0] : undefined)
      if (chosen !== undefined) {
        event.preventDefault()
        this.pick(chosen)
      }
    } else if (event.key === 'Escape') {
      if (this.expanded) {
        event.preventDefault()
        this.expanded = false
      }
    }
  }

  protected override render(): TemplateResult {
    const shown = this.shown
    const open = this.#open
    return html`<input
        part="input"
        type="search"
        role="combobox"
        aria-label=${this.label}
        aria-expanded=${String(open)}
        aria-controls="results"
        aria-autocomplete="list"
        aria-activedescendant=${open && this.active >= 0 ? `result-${this.active}` : nothing}
        autocomplete="off"
        spellcheck="false"
        placeholder=${this.placeholder ?? nothing}
        .value=${this.query}
        @input=${this.#input}
        @keydown=${this.#key}
        @blur=${() => {
          this.expanded = false
        }}
        @focus=${() => {
          this.expanded = this.query.trim() !== ''
        }}
      />
      <ul id="results" role="listbox" part="results" aria-label=${this.label} ?hidden=${!open}>
        ${
          shown.length === 0
            ? html`<li class="none" part="none" role="presentation">${this.emptyLabel}</li>`
            : shown.map(
                (result, index) =>
                  html`<li
                  id=${`result-${index}`}
                  role="option"
                  part=${index === this.active ? 'result active' : 'result'}
                  aria-selected=${index === this.active ? 'true' : 'false'}
                  @mousedown=${(event: Event) => event.preventDefault()}
                  @click=${() => this.pick(result)}
                >
                  <span>${result.label}</span>${
                    result.kicker
                      ? html`<span class="kicker" part="kicker">${result.kicker}</span>`
                      : nothing
                  }
                </li>`
              )
        }
      </ul>`
  }
}

define('st-search', StSearch)
