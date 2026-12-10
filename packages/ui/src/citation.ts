// <st-citation>: the chip that says where a rule came from, "SRD 2.0 p.12",
// in the format @srdtown/core's formatCitation prints. With an `href` it
// links to the source (the book's PDF page or its licence page).
import { formatCitation } from '@srdtown/core'
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

export class StCitation extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: inline-flex;
        vertical-align: baseline;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        padding: 0.1em 0.5em;
        border: var(--_border) solid var(--_line);
        border-radius: 999px;
        background: var(--_sunken);
        color: var(--_ink-muted);
        font: 500 0.8125rem / 1.4 var(--_font-mono);
        text-decoration: none;
        white-space: nowrap;
      }
      a.chip:hover {
        border-color: var(--_line-strong);
        color: var(--_ink);
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    book: { type: String },
    page: { type: Number },
    href: { type: String }
  }

  /** The book, as the game's config names it ("SRD 2.0", "Core"). */
  declare book: string
  /** The PDF page, counted from 1. Without one, the chip names the book alone. */
  declare page: number | undefined
  declare href: string | undefined

  constructor() {
    super()
    this.book = ''
  }

  protected override render(): TemplateResult {
    const page =
      this.page !== undefined && Number.isInteger(this.page) && this.page > 0
        ? this.page
        : undefined
    const text = page === undefined ? this.book : formatCitation({ book: this.book, page })
    const spoken =
      page === undefined ? `Source: ${this.book}` : `Source: ${this.book}, page ${page}`
    // Read aloud as "Source: SRD 2.0, page 12" rather than "p dot 12".
    const inner = html`<span aria-hidden="true">${text}</span><span class="visually-hidden">${spoken}</span>`
    return this.href
      ? html`<a class="chip" part="chip" href=${this.href}>${inner}</a>`
      : html`<span class="chip" part="chip">${inner}</span>`
  }
}

define('st-citation', StCitation)
