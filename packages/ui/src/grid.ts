// <st-grid>: as many equal columns as fit, each at least `min` wide.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define, spaceRules } from './internal/element'
import type { Space } from './internal/element'
import { tokens } from './internal/styles'

export class StGrid extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: grid;
        --_min: var(--st-grid-min, 16rem);
        grid-template-columns: repeat(auto-fill, minmax(min(var(--_min), 100%), 1fr));
        gap: var(--_space-4);
      }
      :host([min='narrow']) {
        --_min: 11rem;
      }
      :host([min='wide']) {
        --_min: 22rem;
      }
    `,
    spaceRules('gap', 'gap')
  ]

  static override properties: PropertyDeclarations = {
    gap: { type: Number, reflect: true },
    min: { type: String, reflect: true }
  }

  /** The gap, 0 to 6. Defaults to 4. */
  declare gap: Space | undefined
  /**
   * The narrowest a column may get: `narrow` (11rem), `wide` (22rem), or 16rem
   * by default. Any other width: set `--st-grid-min` on the element.
   */
  declare min: 'narrow' | 'wide' | undefined

  protected override render(): TemplateResult {
    return html`<slot></slot>`
  }
}

define('st-grid', StGrid)
