// <st-cluster>: children in a row that wraps, such as chips, buttons or links.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define, spaceRules } from './internal/element'
import type { Space } from './internal/element'
import { tokens } from './internal/styles'

export class StCluster extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--_space-2);
      }
      :host([justify='center']) {
        justify-content: center;
      }
      :host([justify='end']) {
        justify-content: flex-end;
      }
      :host([justify='between']) {
        justify-content: space-between;
      }
      :host([align='start']) {
        align-items: flex-start;
      }
      :host([align='baseline']) {
        align-items: baseline;
      }
      :host([nowrap]) {
        flex-wrap: nowrap;
      }
    `,
    spaceRules('gap', 'gap')
  ]

  static override properties: PropertyDeclarations = {
    gap: { type: Number, reflect: true },
    justify: { type: String, reflect: true },
    align: { type: String, reflect: true },
    nowrap: { type: Boolean, reflect: true }
  }

  /** The gap, 0 to 6. Defaults to 2. */
  declare gap: Space | undefined
  /** Main-axis placement: `start` (the default), `center`, `end` or `between`. */
  declare justify: 'start' | 'center' | 'end' | 'between' | undefined
  /** Cross-axis alignment: `center` (the default), `start` or `baseline`. */
  declare align: 'center' | 'start' | 'baseline' | undefined
  /** Keeps the row on one line. */
  declare nowrap: boolean

  constructor() {
    super()
    this.nowrap = false
  }

  protected override render(): TemplateResult {
    return html`<slot></slot>`
  }
}

define('st-cluster', StCluster)
