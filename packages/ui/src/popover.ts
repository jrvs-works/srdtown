// <st-popover>: a panel that opens from a trigger, such as a filter menu or a
// term's definition. The trigger goes in the `trigger` slot (a button); the
// panel's content in the default slot. Click the trigger to toggle, Escape or
// a click outside to close. Fires `st-toggle` with `{ open }`.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, PropertyValues, TemplateResult } from 'lit'
import { StElement, define, emit } from './internal/element'
import { tokens } from './internal/styles'

export type StToggleEvent = CustomEvent<{ readonly open: boolean }>

export class StPopover extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        position: relative;
        display: inline-block;
      }
      .panel {
        position: absolute;
        inset-block-start: calc(100% + var(--_space-1));
        inset-inline-start: 0;
        z-index: 20;
        min-inline-size: 12rem;
        max-inline-size: min(24rem, 100vw - 2 * var(--_space-4));
        padding: var(--_space-3);
        border: var(--_border) solid var(--_line);
        border-radius: var(--_radius-lg);
        background: var(--_raised);
        color: var(--_ink);
        box-shadow: var(--_shadow);
      }
      :host([align='end']) .panel {
        inset-inline: auto 0;
      }
      .panel[hidden] {
        display: none;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    open: { type: Boolean, reflect: true },
    align: { type: String, reflect: true },
    label: { type: String }
  }

  declare open: boolean
  /** Which edge of the trigger the panel lines up with: `start` (the default) or `end`. */
  declare align: 'start' | 'end'
  /** The panel's accessible name. */
  declare label: string | undefined

  readonly #outside = (event: Event): void => {
    if (!event.composedPath().includes(this)) this.toggle(false)
  }

  constructor() {
    super()
    this.open = false
    this.align = 'start'
    this.addEventListener('click', event => {
      const trigger = this.#trigger()
      if (trigger !== undefined && event.composedPath().includes(trigger)) this.toggle()
    })
    this.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.open) {
        // preventDefault, too, so a dialog around it stays open.
        event.preventDefault()
        event.stopPropagation()
        this.toggle(false)
        this.#trigger()?.focus()
      }
    })
  }

  /** The control in the `trigger` slot: the slotted element, or the first control inside it (an Astro wrapper's slot holder). */
  #trigger(): HTMLElement | undefined {
    const slotted = [...this.children].find(child => child.getAttribute('slot') === 'trigger')
    if (!(slotted instanceof HTMLElement)) return undefined
    if (slotted.matches('button, a[href], [tabindex], st-button')) return slotted
    return slotted.querySelector<HTMLElement>('button, a[href], [tabindex], st-button') ?? slotted
  }

  /** Opens, closes (`force`) or flips the panel, and fires `st-toggle` when that changes it. */
  toggle(force?: boolean): void {
    const next = force ?? !this.open
    if (next === this.open) return
    this.open = next
    emit(this, 'st-toggle', { open: next }, false, false)
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // Moved while open: listen for outside clicks again.
    if (this.open) document.addEventListener('click', this.#outside)
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    document.removeEventListener('click', this.#outside)
  }

  protected override updated(changed: PropertyValues<this>): void {
    const trigger = this.#trigger()
    // An <st-button> puts it on the real button inside its shadow root.
    if (trigger?.localName === 'st-button') Reflect.set(trigger, 'expanded', this.open)
    else trigger?.setAttribute('aria-expanded', String(this.open))
    if (!changed.has('open')) return
    if (this.open) document.addEventListener('click', this.#outside)
    else document.removeEventListener('click', this.#outside)
  }

  protected override render(): TemplateResult {
    return html`<slot name="trigger"></slot
      ><div class="panel" part="panel" role="group" aria-label=${this.label ?? 'More'} ?hidden=${!this.open}>
        <slot></slot>
      </div>`
  }
}

define('st-popover', StPopover)
