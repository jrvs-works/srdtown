// <st-dialog>: a modal dialog on the native <dialog>, so focus is trapped,
// Escape closes it and the page behind is inert. Set `open` (or call
// `show()`) to open it; it fires `st-close` with `{ reason }` when it closes.
// Content goes in the default slot, buttons in the `actions` slot.
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, PropertyValues, TemplateResult } from 'lit'
import { StElement, define, emit, hasSlotted, watchChildren } from './internal/element'
import { tokens } from './internal/styles'

/** Why the dialog closed: its close button, Escape, a press outside it, or the page. */
export type DialogCloseReason = 'button' | 'escape' | 'backdrop' | 'action'
export type StCloseEvent = CustomEvent<{ readonly reason: DialogCloseReason }>

export class StDialog extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: contents;
      }
      dialog {
        inline-size: min(100% - 2 * var(--_space-4), var(--_width, 32rem));
        max-block-size: min(100dvh - 2 * var(--_space-4), 48rem);
        padding: 0;
        border: var(--_border) solid var(--_line);
        border-radius: var(--_radius-lg);
        background: var(--_raised);
        color: var(--_ink);
        box-shadow: var(--_shadow);
        font: var(--_text-md) / 1.5 var(--_font-body);
      }
      :host([size='wide']) {
        --_width: 48rem;
      }
      dialog::backdrop {
        background: var(--_overlay);
      }
      header {
        display: flex;
        align-items: center;
        gap: var(--_space-3);
        padding: var(--_space-3) var(--_space-3) var(--_space-3) var(--_space-5);
        border-block-end: var(--_border) solid var(--_line);
      }
      h2 {
        flex: 1;
        margin: 0;
        font: 700 var(--_text-lg) / 1.25 var(--_font-display);
      }
      .close {
        display: inline-grid;
        place-items: center;
        inline-size: var(--_tap);
        block-size: var(--_tap);
        border: 0;
        border-radius: var(--_radius);
        background: none;
        color: var(--_ink-muted);
        font-size: 1.5rem;
        line-height: 1;
        cursor: pointer;
      }
      .close:hover {
        background: var(--_sunken);
        color: var(--_ink);
      }
      .body {
        padding: var(--_space-5);
        overflow: auto;
      }
      footer {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--_space-2);
        padding: 0 var(--_space-5) var(--_space-5);
      }
      footer[hidden] {
        display: none;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    open: { type: Boolean, reflect: true },
    heading: { type: String },
    size: { type: String, reflect: true },
    closeLabel: { type: String, attribute: 'close-label' },
    hasActions: { state: true }
  }

  declare open: boolean
  declare heading: string
  /** `default` (32rem) or `wide` (48rem). */
  declare size: 'default' | 'wide'
  /** The close button's accessible name. Defaults to "Close". */
  declare closeLabel: string
  declare hasActions: boolean

  constructor() {
    super()
    this.open = false
    this.heading = ''
    this.size = 'default'
    this.closeLabel = 'Close'
    // Shown until the client finds no actions, so server-rendered actions show.
    this.hasActions = true
  }

  #stop: (() => void) | undefined

  override connectedCallback(): void {
    super.connectedCallback()
    this.#stop = watchChildren(this, () => {
      this.hasActions = hasSlotted(this, 'actions')
    })
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#stop?.()
  }

  get #dialog(): HTMLDialogElement | null {
    return this.renderRoot.querySelector('dialog')
  }

  /** Opens the dialog. */
  show(): void {
    this.open = true
  }

  /** Closes the dialog and fires `st-close` with `reason` (default `action`). */
  close(reason: DialogCloseReason = 'action'): void {
    if (!this.open) return
    this.open = false
    emit(this, 'st-close', { reason })
  }

  protected override updated(changed: PropertyValues<this>): void {
    if (!changed.has('open')) return
    const dialog = this.#dialog
    if (dialog === null) return
    if (this.open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    } else if (!this.open && dialog.open) {
      dialog.close()
    }
  }

  #cancel(event: Event): void {
    event.preventDefault()
    this.close('escape')
  }

  #closed(): void {
    // The browser closed the dialog itself, without a cancel event (Chrome does
    // on a second Escape): keep the element's state and listeners in step.
    // A close queued before the dialog was opened again is stale: ignore it.
    const dialog = this.#dialog
    if (this.open && dialog !== null && !dialog.open) this.close('escape')
  }

  /** Where the last press started, so a drag that ends on the backdrop is not a backdrop click. */
  #pressed: EventTarget | null = null

  #backdrop(event: MouseEvent): void {
    const dialog = event.currentTarget as HTMLDialogElement
    const started = this.#pressed
    this.#pressed = null
    if (event.target !== dialog || started !== dialog) return
    // The <dialog> is the target both for its backdrop and for its own padding
    // or scrollbar: close only when the press was outside its box.
    const box = dialog.getBoundingClientRect()
    const inside =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom
    if (!inside || box.width === 0) this.close('backdrop')
  }

  protected override render(): TemplateResult {
    return html`<dialog
      part="dialog"
      aria-labelledby=${this.heading ? 'heading' : nothing}
      @cancel=${this.#cancel}
      @close=${this.#closed}
      @pointerdown=${(event: PointerEvent) => {
        this.#pressed = event.target
      }}
      @click=${this.#backdrop}
    >
      <header part="header">
        <h2 id="heading">${this.heading}</h2>
        <button class="close" type="button" aria-label=${this.closeLabel} @click=${() => this.close('button')}>
          <span aria-hidden="true">×</span>
        </button>
      </header>
      <div class="body" part="body"><slot></slot></div>
      <footer part="actions" ?hidden=${!this.hasActions}>
        <slot name="actions"></slot>
      </footer>
    </dialog>`
  }
}

define('st-dialog', StDialog)
