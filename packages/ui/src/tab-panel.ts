// <st-tab-panel>: one panel of an <st-tabs>. Its `label` names its tab. Only
// the selected panel shows; mark the first one to show `selected` in the
// markup, so a server-rendered page shows it before any script runs.
import { css, html } from 'lit'
import type {
  CSSResultGroup,
  LitElement,
  PropertyDeclarations,
  PropertyValues,
  TemplateResult
} from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

export class StTabPanel extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: block;
      }
      :host(:not([selected])) {
        display: none;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    label: { type: String, reflect: true },
    selected: { type: Boolean, reflect: true }
  }

  declare label: string
  declare selected: boolean

  constructor() {
    super()
    this.label = ''
    this.selected = false
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.setAttribute('role', 'tabpanel')
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0
  }

  protected override updated(changed: PropertyValues<this>): void {
    // A panel paired with a written <st-tab> is labelled by that tab instead.
    if (!this.hasAttribute('aria-labelledby')) {
      if (this.label) this.setAttribute('aria-label', this.label)
      else this.removeAttribute('aria-label')
    }
    // The tab that shows this label is drawn by the <st-tabs> around it. A tabs
    // element not upgraded yet (its script loads after this one) reads every
    // label when it first renders, so it needs no nudge.
    const tabs = this.closest('st-tabs') as Partial<LitElement> | null
    if (
      changed.has('label') &&
      tabs?.localName === 'st-tabs' &&
      typeof tabs.requestUpdate === 'function'
    )
      tabs.requestUpdate()
  }

  protected override render(): TemplateResult {
    return html`<slot></slot>`
  }
}

define('st-tab-panel', StTabPanel)
