// <st-toaster>: where short notices appear ("Copied", "Saved", "Could not
// reach the server"), announced to screen readers through a live region.
// `toast()` posts one; it finds the page's <st-toaster> or adds one to the
// body. Notices go away after `duration` ms (0 keeps them until closed).
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { repeat } from 'lit/directives/repeat.js'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

/** A notice's colour: `info` (the default), `success`, `warning` or `danger`. */
export type ToastTone = 'info' | 'success' | 'warning' | 'danger'

export interface ToastOptions {
  readonly tone?: ToastTone
  /** Milliseconds before it goes. Defaults to 4000; 0 keeps it until closed. */
  readonly duration?: number
}

interface Toast {
  readonly id: number
  readonly message: string
  readonly tone: ToastTone
}

let nextId = 1

export class StToaster extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        position: fixed;
        inset-block-end: var(--_space-4);
        inset-inline: var(--_space-4);
        z-index: 100;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--_space-2);
        pointer-events: none;
      }
      .region {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: var(--_space-2);
      }
      .toast {
        display: flex;
        align-items: center;
        gap: var(--_space-3);
        max-inline-size: 32rem;
        padding: var(--_space-2) var(--_space-2) var(--_space-2) var(--_space-4);
        border-inline-start: 4px solid var(--_tone);
        border-radius: var(--_radius);
        background: var(--_ink);
        color: var(--_ground);
        box-shadow: var(--_shadow);
        font: 500 var(--_text-sm) / 1.4 var(--_font-body);
        pointer-events: auto;
        animation: rise var(--_motion) ease-out;
        --_tone: var(--_brand);
      }
      .toast[data-tone='success'] {
        --_tone: var(--_success);
      }
      .toast[data-tone='warning'] {
        --_tone: var(--_warning);
      }
      .toast[data-tone='danger'] {
        --_tone: var(--_danger);
      }
      button {
        inline-size: 2rem;
        block-size: 2rem;
        border: 0;
        border-radius: var(--_radius);
        background: none;
        color: inherit;
        font-size: 1.25rem;
        cursor: pointer;
      }
      @keyframes rise {
        from {
          opacity: 0;
          translate: 0 0.5rem;
        }
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    toasts: { state: true },
    closeLabel: { type: String, attribute: 'close-label' }
  }

  declare toasts: readonly Toast[]
  /** The close buttons' accessible name. Defaults to "Dismiss". */
  declare closeLabel: string

  constructor() {
    super()
    this.toasts = []
    this.closeLabel = 'Dismiss'
  }

  /** Shows `message`; returns a function that takes it away. */
  post(message: string, options: ToastOptions = {}): () => void {
    const toast: Toast = { id: nextId++, message, tone: options.tone ?? 'info' }
    this.toasts = [...this.toasts, toast]
    const dismiss = (): void => {
      this.toasts = this.toasts.filter(item => item.id !== toast.id)
    }
    const duration = options.duration ?? 4000
    if (duration > 0) setTimeout(dismiss, duration)
    return dismiss
  }

  protected override render(): TemplateResult {
    return html`<div class="region" role="status" aria-live="polite">
      ${repeat(
        this.toasts,
        toast => toast.id,
        toast =>
          html`<div class="toast" part="toast" data-tone=${toast.tone}>
            <span>${toast.message}</span>
            <button
              type="button"
              aria-label=${this.closeLabel}
              @click=${() => {
                this.toasts = this.toasts.filter(item => item.id !== toast.id)
              }}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>`
      )}
    </div>`
  }
}

define('st-toaster', StToaster)

/** Toasters `toast()` just added, and when each is ready to be posted to. */
const settling = new WeakMap<StToaster, Promise<void>>()

/** Posts a notice to the page's <st-toaster>, adding one if there is none. Returns its dismiss function. */
export function toast(message: string, options: ToastOptions = {}): () => void {
  let toaster = document.querySelector<StToaster>('st-toaster')
  if (toaster === null) {
    // A live region that arrives holding its message is often not read out,
    // so a new toaster goes in empty and takes posts a moment later.
    toaster = document.createElement('st-toaster') as StToaster
    document.body.append(toaster)
    settling.set(toaster, new Promise(resolve => setTimeout(resolve, 100)))
  }
  const ready = settling.get(toaster)
  if (ready === undefined) return toaster.post(message, options)
  const target = toaster
  let dismiss: (() => void) | undefined
  let cancelled = false
  // Posts wait their turn in call order, so they show in the order they were made.
  void ready.then(() => {
    settling.delete(target)
    if (!cancelled) dismiss = target.post(message, options)
  })
  return () => {
    cancelled = true
    dismiss?.()
  }
}
