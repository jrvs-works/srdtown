// <st-note>: a boxed aside in running text: an erratum that corrects the
// page, a tip, or a warning. The heading defaults by tone ("Errata", "Note",
// "Warning"); the site's words go in the slot.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

export type NoteTone = 'info' | 'errata' | 'warning'

const HEADINGS: Readonly<Record<NoteTone, string>> = {
  info: 'Note',
  errata: 'Errata',
  warning: 'Warning'
}

export class StNote extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: block;
        padding: var(--_space-3) var(--_space-4);
        border: var(--_border) solid var(--_line);
        border-inline-start: 4px solid var(--_tone);
        border-radius: var(--_radius);
        background: var(--_sunken);
        --_tone: var(--_brand);
      }
      :host([tone='errata']) {
        --_tone: var(--_accent);
      }
      :host([tone='warning']) {
        --_tone: var(--_warning);
      }
      strong {
        display: block;
        margin-block-end: var(--_space-1);
        font: 700 var(--_text-sm) / 1.3 var(--_font-display);
        color: var(--_ink);
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    tone: { type: String, reflect: true },
    heading: { type: String }
  }

  declare tone: NoteTone
  declare heading: string | undefined

  constructor() {
    super()
    this.tone = 'info'
  }

  protected override render(): TemplateResult {
    return html`<aside part="note" aria-label=${this.heading ?? HEADINGS[this.tone] ?? 'Note'}>
      <strong part="heading">${this.heading ?? HEADINGS[this.tone] ?? 'Note'}</strong><slot></slot>
    </aside>`
  }
}

define('st-note', StNote)
