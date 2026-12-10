// <st-tooltip>: a short label that shows over its content on hover and on
// keyboard focus, and hides on Escape. It also sets the text as the content's
// accessible description, so screen readers hear it without the bubble.
// Tooltips hold a few words; anything a reader needs belongs on the page.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

export class StTooltip extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        position: relative;
        display: inline-flex;
      }
      .tip {
        position: absolute;
        inset-block-end: calc(100% + 6px);
        inset-inline-start: 50%;
        z-index: 10;
        translate: -50% 0;
        inline-size: max-content;
        max-inline-size: 16rem;
        padding: var(--_space-1) var(--_space-2);
        border-radius: var(--_radius);
        background: var(--_ink);
        color: var(--_ground);
        font: 500 var(--_text-sm) / 1.3 var(--_font-body);
        pointer-events: none;
        opacity: 0;
        visibility: hidden;
        transition: opacity var(--_motion);
      }
      :host([placement='bottom']) .tip {
        inset-block: calc(100% + 6px) auto;
      }
      :host(:hover:not([dismissed])) .tip,
      :host(:focus-within:not([dismissed])) .tip {
        opacity: 1;
        visibility: visible;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    text: { type: String },
    placement: { type: String, reflect: true }
  }

  declare text: string
  /** `top` (the default) or `bottom`. */
  declare placement: 'top' | 'bottom'

  constructor() {
    super()
    this.text = ''
    this.placement = 'top'
    this.addEventListener('keydown', event => {
      if (event.key === 'Escape') this.setAttribute('dismissed', '')
    })
    const reset = (): void => this.removeAttribute('dismissed')
    this.addEventListener('pointerleave', reset)
    this.addEventListener('focusout', reset)
  }

  protected override updated(): void {
    this.#describe()
  }

  #described: Element | undefined

  #describe(): void {
    const target = this.firstElementChild ?? undefined
    if (this.#described !== undefined && this.#described !== target) {
      this.#described.removeAttribute('aria-description')
    }
    this.#described = target
    if (target === undefined) return
    if (this.text) target.setAttribute('aria-description', this.text)
    else target.removeAttribute('aria-description')
  }

  protected override render(): TemplateResult {
    return html`<slot @slotchange=${this.#describe}></slot><span class="tip" part="tip" aria-hidden="true"
        >${this.text}</span
      >`
  }
}

define('st-tooltip', StTooltip)
