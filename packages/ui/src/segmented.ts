// <st-segmented>: pick one of a few options laid out in a row, such as a view
// (list or cards) or a sort. A radio group: arrow keys move and pick. Fires
// `change`, and takes part in a form under its `name`.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, PropertyValues, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

/** One choice: what it submits and what it says. */
export interface SegmentedOption {
  readonly value: string
  readonly label: string
}

export class StSegmented extends StElement {
  static formAssociated = true

  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: inline-flex;
      }
      [role='radiogroup'] {
        display: inline-flex;
        padding: 3px;
        gap: 2px;
        border: var(--_border) solid var(--_line-strong);
        border-radius: var(--_radius);
        background: var(--_sunken);
      }
      [role='radio'] {
        min-block-size: calc(var(--_tap) - 8px);
        padding: 0 var(--_space-3);
        border: 0;
        border-radius: calc(var(--_radius) - 2px);
        background: none;
        color: var(--_ink-muted);
        font: 600 var(--_text-sm) / 1.2 var(--_font-body);
        cursor: pointer;
      }
      [role='radio'][aria-checked='true'] {
        background: var(--_raised);
        color: var(--_ink);
        box-shadow: 0 1px 2px rgb(0 0 0 / 0.15);
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    options: { type: Array },
    value: { type: String, reflect: true },
    label: { type: String },
    name: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true },
    formDisabled: { state: true }
  }

  /** The choices; as an attribute, JSON. */
  declare options: readonly SegmentedOption[]
  /** The chosen option's value. Defaults to the first option. */
  declare value: string | undefined
  /** The group's accessible name. */
  declare label: string | undefined
  declare name: string | undefined
  declare disabled: boolean
  /** Set by a disabled fieldset around it. */
  declare formDisabled: boolean

  readonly #internals: ElementInternals | undefined

  constructor() {
    super()
    this.options = []
    this.disabled = false
    this.formDisabled = false
    this.#internals =
      typeof this.attachInternals === 'function' ? this.attachInternals() : undefined
  }

  /** The options, or none while a wrapper has cleared them. */
  get #options(): readonly SegmentedOption[] {
    return this.options ?? []
  }

  get #current(): string | undefined {
    return this.value ?? this.#options[0]?.value
  }

  #initial: string | undefined
  #captured = false

  override connectedCallback(): void {
    super.connectedCallback()
    if (this.#captured) return
    this.#captured = true
    this.#initial = this.value
  }

  protected override updated(changed: PropertyValues<this>): void {
    if (
      changed.has('value') ||
      changed.has('options') ||
      changed.has('disabled') ||
      changed.has('formDisabled')
    ) {
      this.#internals?.setFormValue(this.#off ? null : (this.#current ?? null))
    }
  }

  /** Called by the form when it resets: back to the first value. */
  formResetCallback(): void {
    this.value = this.#initial
  }

  /** Called when a fieldset around it is disabled or enabled; the element's own `disabled` is left alone. */
  formDisabledCallback(disabled: boolean): void {
    this.formDisabled = disabled
  }

  /** Disabled by its own attribute or by a disabled fieldset around it. */
  get #off(): boolean {
    return this.disabled || this.formDisabled
  }

  /** Picks `value` and fires `change`, as a press does. */
  choose(value: string): void {
    if (
      this.#off ||
      value === this.#current ||
      !this.#options.some(option => option.value === value)
    )
      return
    this.value = value
    this.dispatchEvent(new Event('change', { bubbles: true }))
  }

  #key(event: KeyboardEvent): void {
    const options = this.#options
    const index = options.findIndex(option => option.value === this.#current)
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (step === undefined || this.#off || options.length === 0) return
    event.preventDefault()
    const next = options[(index + step + options.length) % options.length]
    if (next === undefined) return
    this.choose(next.value)
    void this.updateComplete.then(() => {
      this.renderRoot.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    })
  }

  protected override render(): TemplateResult {
    const current = this.#current
    // One option is always in the tab order, even when `value` matches none.
    const reachable = this.#options.some(option => option.value === current)
      ? current
      : this.#options[0]?.value
    return html`<div role="radiogroup" part="group" aria-label=${this.label ?? 'Options'} @keydown=${this.#key}>
      ${this.#options.map(
        option =>
          html`<button
            type="button"
            role="radio"
            part="option"
            aria-checked=${option.value === current ? 'true' : 'false'}
            tabindex=${option.value === reachable ? 0 : -1}
            ?disabled=${this.#off}
            @click=${() => this.choose(option.value)}
          >${option.label}</button>`
      )}
    </div>`
  }
}

define('st-segmented', StSegmented)
