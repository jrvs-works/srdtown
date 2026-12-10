// <st-stack>: children in a column with an even gap between them.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define, spaceRules } from './internal/element'
import type { Space } from './internal/element'
import { tokens } from './internal/styles'

export class StStack extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--_space-4);
      }
      :host([align='start']) {
        align-items: flex-start;
      }
      :host([align='center']) {
        align-items: center;
      }
      :host([align='end']) {
        align-items: flex-end;
      }
    `,
    spaceRules('gap', 'gap')
  ]

  static override properties: PropertyDeclarations = {
    gap: { type: Number, reflect: true },
    align: { type: String, reflect: true }
  }

  /** The gap, 0 to 6. Defaults to 4. */
  declare gap: Space | undefined
  /** Cross-axis alignment: `start`, `center` or `end`. Stretches by default. */
  declare align: 'start' | 'center' | 'end' | undefined

  protected override render(): TemplateResult {
    return html`<slot></slot>`
  }
}

define('st-stack', StStack)
