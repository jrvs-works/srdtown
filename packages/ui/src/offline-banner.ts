// <st-offline-banner>: a strip that appears while the browser is offline and
// goes when it reconnects, announced politely. Its words are its content.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

export class StOfflineBanner extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: block;
      }
      div {
        padding: var(--_space-2) var(--_space-4);
        background: var(--_ink);
        color: var(--_ground);
        font: 500 var(--_text-sm) / 1.4 var(--_font-body);
        text-align: center;
      }
      div[hidden] {
        display: none;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    offline: { type: Boolean, reflect: true }
  }

  /** True while the browser is offline. */
  declare offline: boolean

  readonly #update = (): void => {
    this.offline = !navigator.onLine
  }

  constructor() {
    super()
    this.offline = false
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.#update()
    addEventListener('online', this.#update)
    addEventListener('offline', this.#update)
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    removeEventListener('online', this.#update)
    removeEventListener('offline', this.#update)
  }

  protected override render(): TemplateResult {
    return html`<div role="status" part="banner" ?hidden=${!this.offline}>
      <slot>You are offline. Pages you have opened before still work.</slot>
    </div>`
  }
}

define('st-offline-banner', StOfflineBanner)
