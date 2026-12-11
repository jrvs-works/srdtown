// <st-radio>: one option of several, its label its content, inside an
// <st-radio-group> (`@srdtown/ui/radio-group`), which holds the choice. A
// radio outside a group checks itself on a press and unchecks nothing.
//
// With `native`, <st-radio> holds the site's own <input type="radio"> (inside
// the site's own <label>, or alone; a label outside names it with `for`) and stays out of the way: the browser
// groups the inputs by `name`, the arrow keys and form behaviour are its own,
// tests find it by role, and it works before script. The host draws nothing.
// Its look is the site's own rules, or the kit's from `@srdtown/ui/choice.css`
// (at zero specificity, so the site's rules win). Parts: control (the radio's
// row), box (its dot).
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, PropertyValues, TemplateResult } from 'lit'
import { choice } from './internal/choice'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

export class StRadio extends StElement {
  static override shadowRootOptions: ShadowRootInit = { mode: 'open', delegatesFocus: true }

  static override styles: CSSResultGroup = [
    tokens,
    choice,
    css`
      [role='radio'] {
        display: inline-flex;
        align-items: center;
        gap: var(--_space-2);
        min-block-size: var(--_tap);
        color: var(--_ink);
        font: var(--_text-md) / 1.3 var(--_font-body);
        cursor: pointer;
      }
      [role='radio']:focus-visible {
        outline: none;
      }
      [role='radio']:focus-visible .dot {
        outline: 2px solid var(--_focus);
        outline-offset: 2px;
      }
      .dot {
        flex: none;
        display: grid;
        place-items: center;
        inline-size: 1.5rem;
        block-size: 1.5rem;
        box-sizing: border-box;
        border: 2px solid var(--_line-strong);
        border-radius: 50%;
        background: var(--_raised);
      }
      .dot::after {
        content: '';
        inline-size: 0.75rem;
        block-size: 0.75rem;
        border-radius: 50%;
        background: var(--_brand);
        scale: 0;
        transition: scale var(--_motion);
      }
      [aria-checked='true'] .dot {
        border-color: var(--_brand);
      }
      [aria-checked='true'] .dot::after {
        scale: 1;
      }
      [aria-disabled='true'] {
        cursor: not-allowed;
        opacity: 0.55;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    value: { type: String, reflect: true },
    checked: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    native: { type: Boolean, reflect: true },
    tabbable: { state: true },
    groupDisabled: { state: true },
    hostLabel: { type: String, attribute: 'aria-label' }
  }

  /** What the group takes as its value when this one is chosen. Defaults to "on", as a native radio's does. */
  declare value: string
  declare checked: boolean
  declare disabled: boolean
  /**
   * The site's own radio in the slot, kept in the page; the element draws
   * nothing.
   */
  declare native: boolean
  /** The group's one tab stop. Set by the group. */
  declare tabbable: boolean
  /** Its group is disabled. Set by the group. */
  declare groupDisabled: boolean
  /** The host's own aria-label, carried onto the radio inside: its name when it has no words. */
  declare hostLabel: string | undefined

  constructor() {
    super()
    this.value = 'on'
    this.checked = false
    this.disabled = false
    this.native = false
    this.tabbable = true
    this.groupDisabled = false
    // host.click() presses it, as it does a native radio.
    this.addEventListener('click', event => {
      if (!this.native && event.composedPath()[0] === this) this.choose()
    })
  }

  get #off(): boolean {
    return this.disabled || this.groupDisabled
  }

  /** Set from the group's write until the next render, so that write is not read as the page's. */
  #byGroup = false
  #groupChecked = false
  /** The page wrote `checked` and it has not rendered yet: the group leaves it alone till then. */
  #pageWrote = false

  /** The group's state for this radio: chosen, its one tab stop, disabled with it. */
  mark(checked: boolean, tabbable: boolean, groupDisabled: boolean): void {
    // The page wrote `checked` since the last render: that write is newer, so it
    // stands, and this radio reports it to the group as it renders.
    if (this.isUpdatePending && !this.#byGroup && this.checked !== this.#renderedChecked)
      this.#pageWrote = true
    if (this.tabbable !== tabbable) this.tabbable = tabbable
    if (this.groupDisabled !== groupDisabled) this.groupDisabled = groupDisabled
    if (this.#pageWrote) return
    this.#byGroup = true
    this.#groupChecked = checked
    if (this.checked !== checked) this.checked = checked
    if (!this.isUpdatePending) this.#byGroup = false
  }

  protected override updated(): void {
    this.#byGroup = false
    this.#pageWrote = false
    this.#renderedChecked = this.checked
  }

  /** `checked` as last rendered. */
  #renderedChecked = false

  override connectedCallback(): void {
    super.connectedCallback()
    // In a group only the chosen radio is a tab stop until the group says which.
    if (this.closest('st-radio-group') !== null) this.tabbable = this.hasAttribute('checked')
    else this.#leaveGroup()
    // Added checked to a group that already has its choice: this one takes it.
    if (this.checked && !this.native) this.#group()?.take?.(this)
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#leaveGroup()
  }

  /** Out of a group, nothing the group set holds: its own tab stop, its own disabled. */
  #leaveGroup(): void {
    this.tabbable = true
    this.groupDisabled = false
  }

  #group():
    | (HTMLElement & {
        take?: (radio: StRadio) => void
        release?: (radio: StRadio) => void
      })
    | null {
    return this.closest('st-radio-group')
  }

  override willUpdate(changed: PropertyValues<this>): void {
    // The page checked this radio, or renamed the chosen one: the group takes its value.
    // (A radio's first render is the group's to read, from its attributes.)
    // Checked on its first render too, when that came after it joined a settled group.
    const checkedByPage = changed.has('checked') && this.checked && this.isConnected
    const renamed = changed.has('value') && changed.get('value') !== undefined && this.checked
    // A page write after the group's in the same tick still counts: it is the newer.
    const byGroup = this.#byGroup && !this.#pageWrote && this.checked === this.#groupChecked
    if (byGroup || this.native) return
    if (checkedByPage || renamed) this.#group()?.take?.(this)
    else if (changed.has('checked') && changed.get('checked') === true && !this.checked)
      this.#group()?.release?.(this)
  }

  /** Chooses this radio, as a press does: the group fires `change`. */
  choose(): void {
    if (this.#off || this.native) return
    // The group's choose(), read off the element so this file need not import it.
    const group = this.closest<HTMLElement & { choose?: (radio: StRadio) => void }>(
      'st-radio-group'
    )
    if (group !== null) {
      // A group that has not upgraded yet cannot hold the choice: wait for it.
      if (typeof group.choose === 'function') group.choose(this)
      return
    }
    if (this.checked) return
    this.checked = true
    this.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
    this.dispatchEvent(new Event('change', { bubbles: true }))
  }

  #key(event: KeyboardEvent): void {
    if (event.key !== ' ') return
    event.preventDefault()
    this.choose()
  }

  /** Has words beside the box; with none, no gap after it. */
  #labelled = true

  protected override firstUpdated(): void {
    // A slot that never gets content fires no slotchange: read it once here.
    const slot = this.renderRoot.querySelector<HTMLSlotElement>('.words slot')
    if (slot !== null) this.#label(slot)
  }

  #slotchange(event: Event): void {
    this.#label(event.target as HTMLSlotElement)
  }

  #label(slot: HTMLSlotElement): void {
    const labelled = slot
      .assignedNodes({ flatten: true })
      .some(
        node =>
          node.nodeType === Node.ELEMENT_NODE ||
          (node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim() !== '')
      )
    if (labelled === this.#labelled) return
    this.#labelled = labelled
    this.requestUpdate()
  }

  protected override render(): TemplateResult {
    if (this.native) return html`<slot></slot>`
    return html`<div
      role="radio"
      part="control"
      aria-checked=${this.checked ? 'true' : 'false'}
      aria-label=${this.hostLabel ?? nothing}
      aria-disabled=${this.#off ? 'true' : nothing}
      tabindex=${this.#off ? nothing : this.tabbable ? '0' : '-1'}
      @click=${() => this.choose()}
      @keydown=${this.#key}
    ><span class="dot" part="box"></span><span class=${this.#labelled ? 'words' : 'words empty'}><slot @slotchange=${this.#slotchange}></slot></span></div>`
  }
}

define('st-radio', StRadio)
