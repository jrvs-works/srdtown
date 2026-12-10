// <st-field>: a labelled text input (or textarea) with a hint and an error
// line. The label, input, hint and error live in one shadow root, so the
// label and descriptions are wired to the input; it takes part in the form
// around it like a native input, under its `name`.
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, PropertyValues, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

/** The input types a field supports. `multiline` makes a textarea instead. */
export type FieldType = 'text' | 'search' | 'email' | 'url' | 'number' | 'password' | 'tel'

export class StField extends StElement {
  static formAssociated = true
  static override shadowRootOptions: ShadowRootInit = { mode: 'open', delegatesFocus: true }

  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: grid;
        gap: var(--_space-1);
        font-family: var(--_font-body);
      }
      label {
        font: 600 var(--_text-sm) / 1.3 var(--_font-body);
        color: var(--_ink);
      }
      .required {
        color: var(--_danger);
      }
      input,
      textarea {
        min-block-size: var(--_tap);
        padding: var(--_space-2) var(--_space-3);
        border: var(--_border) solid var(--_line-strong);
        border-radius: var(--_radius);
        background: var(--_raised);
        color: var(--_ink);
        font: var(--_text-md) / 1.4 var(--_font-body);
        inline-size: 100%;
      }
      textarea {
        min-block-size: 6rem;
        resize: vertical;
      }
      input:focus-visible,
      textarea:focus-visible {
        outline: 2px solid var(--_focus);
        outline-offset: 0;
      }
      .invalid {
        border-color: var(--_danger);
      }
      .hint {
        margin: 0;
        font-size: var(--_text-sm);
        color: var(--_ink-subtle);
      }
      .error {
        margin: 0;
        font-size: var(--_text-sm);
        font-weight: 600;
        color: var(--_danger);
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    label: { type: String },
    name: { type: String, reflect: true },
    value: { type: String },
    type: { type: String },
    placeholder: { type: String },
    hint: { type: String },
    error: { type: String },
    required: { type: Boolean, reflect: true },
    disabled: { type: Boolean, reflect: true },
    formDisabled: { state: true },
    multiline: { type: Boolean },
    autocomplete: { type: String }
  }

  declare label: string
  declare name: string | undefined
  declare value: string
  declare type: FieldType
  declare placeholder: string | undefined
  /** A line under the input that helps fill it in. */
  declare hint: string | undefined
  /** What is wrong with the value. Set it to show the error; clear it to hide. */
  declare error: string | undefined
  declare required: boolean
  declare disabled: boolean
  /** Set by a disabled fieldset around it. */
  declare formDisabled: boolean
  /** A textarea instead of an input. */
  declare multiline: boolean
  declare autocomplete: string | undefined

  readonly #internals: ElementInternals | undefined

  constructor() {
    super()
    this.label = ''
    this.value = ''
    this.type = 'text'
    this.required = false
    this.disabled = false
    this.formDisabled = false
    this.multiline = false
    this.#internals =
      typeof this.attachInternals === 'function' ? this.attachInternals() : undefined
  }

  #initial: string | undefined

  override connectedCallback(): void {
    super.connectedCallback()
    this.#initial ??= this.value
  }

  protected override updated(changed: PropertyValues<this>): void {
    const internals = this.#internals
    if (internals === undefined) return
    if (changed.has('value') || changed.has('disabled') || changed.has('formDisabled'))
      internals.setFormValue(this.#off ? null : this.value)
    // The form checks the host, not the input in its shadow root: mirror the input's validity.
    const control = this.renderRoot.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      '#control'
    )
    if (control !== null && typeof internals.setValidity === 'function') {
      // An `error` the site sets (a server check) blocks submitting too.
      if (this.error) internals.setValidity({ customError: true }, this.error, control)
      else if (control.validity.valid) internals.setValidity({})
      else internals.setValidity(control.validity, control.validationMessage, control)
    }
  }

  /** Called by the form when it resets: back to the first value. */
  formResetCallback(): void {
    this.value = this.#initial ?? ''
  }

  /** Called when a fieldset around it is disabled or enabled; the element's own `disabled` is left alone. */
  formDisabledCallback(disabled: boolean): void {
    this.formDisabled = disabled
  }

  /** Disabled by its own attribute or by a disabled fieldset around it. */
  get #off(): boolean {
    return this.disabled || this.formDisabled
  }

  #input(event: Event): void {
    const target = event.target
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      this.value = target.value
    }
  }

  #key(event: KeyboardEvent): void {
    // The input sits in a shadow root, outside the form, so the browser's
    // Enter-to-submit does not reach it: do it here, as a native input would.
    if (event.key !== 'Enter' || this.multiline || event.isComposing) return
    const form = this.#internals?.form
    if (form === null || form === undefined) return
    event.preventDefault()
    form.requestSubmit()
  }

  #change(): void {
    // A native change event does not cross the shadow boundary; announce it from the host.
    this.dispatchEvent(new Event('change', { bubbles: true }))
  }

  protected override render(): TemplateResult {
    const described = [this.hint ? 'hint' : '', this.error ? 'error' : ''].filter(Boolean).join(' ')
    const common = {
      describedby: described === '' ? nothing : described,
      invalid: this.error ? 'true' : nothing
    }
    const control = this.multiline
      ? html`<textarea
          id="control"
          part="control"
          class=${this.error ? 'invalid' : ''}
          name=${this.name ?? nothing}
          .value=${this.value}
          placeholder=${this.placeholder ?? nothing}
          ?required=${this.required}
          ?disabled=${this.#off}
          aria-describedby=${common.describedby}
          aria-invalid=${common.invalid}
          @input=${this.#input}
          @change=${this.#change}
        ></textarea>`
      : html`<input
          id="control"
          part="control"
          class=${this.error ? 'invalid' : ''}
          type=${this.type}
          name=${this.name ?? nothing}
          .value=${this.value}
          placeholder=${this.placeholder ?? nothing}
          autocomplete=${this.autocomplete ?? nothing}
          ?required=${this.required}
          ?disabled=${this.#off}
          aria-describedby=${common.describedby}
          aria-invalid=${common.invalid}
          @input=${this.#input}
          @change=${this.#change}
          @keydown=${this.#key}
        />`
    return html`<label for="control" part="label"
        >${this.label}${this.required ? html` <span class="required" aria-hidden="true">*</span>` : nothing}</label
      >${control}${this.hint ? html`<p id="hint" class="hint" part="hint">${this.hint}</p>` : nothing}${
        this.error ? html`<p id="error" class="error" part="error">${this.error}</p>` : nothing
      }`
  }
}

define('st-field', StField)
