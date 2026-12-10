// <st-stat-block>: a row of labelled numbers or short values (a <dl>), the
// strip both SRD sites draw under an entity's name. The game decides which
// stats; the kit draws them. Extra content goes in the default slot. A site
// restyles it through its parts: label, stats, stat, stat-label, stat-value.
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

/** One stat: its label and its value. */
export interface Stat {
  readonly label: string
  readonly value: string | number
}

export class StStatBlock extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: block;
      }
      h3 {
        margin: 0 0 var(--_space-2);
        font: 700 var(--_text-sm) / 1.3 var(--_font-display);
        color: var(--_ink-muted);
      }
      dl {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
        gap: var(--_space-2);
        margin: 0;
      }
      div {
        display: grid;
        gap: 2px;
        padding: var(--_space-2) var(--_space-3);
        border: var(--_border) solid var(--_line);
        border-radius: var(--_radius);
        background: var(--_sunken);
      }
      dt {
        font: 600 0.75rem / 1.2 var(--_font-body);
        color: var(--_ink-subtle);
      }
      dd {
        margin: 0;
        font: 700 var(--_text-lg) / 1.2 var(--_font-mono);
        color: var(--_ink);
        font-variant-numeric: tabular-nums;
      }
      :host([inline]) dl {
        display: flex;
        flex-wrap: wrap;
        gap: var(--_space-1) var(--_space-4);
      }
      :host([inline]) div {
        display: flex;
        align-items: baseline;
        gap: var(--_space-1);
        padding: 0;
        border: 0;
        background: none;
      }
      :host([inline]) dd {
        font-size: var(--_text-md);
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    stats: { type: Array },
    label: { type: String },
    inline: { type: Boolean, reflect: true }
  }

  /** The stats, in order; as an attribute, JSON. */
  declare stats: readonly Stat[]
  /** A small heading over the stats. */
  declare label: string | undefined
  /** One line of label-value pairs instead of tiles. */
  declare inline: boolean

  constructor() {
    super()
    this.stats = []
    this.inline = false
  }

  protected override render(): TemplateResult {
    return html`${this.label ? html`<h3 part="label">${this.label}</h3>` : nothing}
      <dl part="stats">
        ${(this.stats ?? []).map(
          stat =>
            html`<div part="stat"><dt part="stat-label">${stat.label}</dt><dd part="stat-value">${stat.value}</dd></div>`
        )}
      </dl>
      <slot></slot>`
  }
}

define('st-stat-block', StStatBlock)
