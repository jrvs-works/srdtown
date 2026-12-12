// <st-srdtown-stamp>: the SRD.town stamp, the book-town and "SRD.town", which
// every site built on the kit carries in its footer (st-footer draws it between
// Rolls by RANDSUM and JRVS.works), linking to srd.town. One colour,
// currentColor, so it takes the footer's ink; it is 2em tall unless the page
// sets a height. `mark-only` drops the name, for a row too narrow for it.
import { css, html, nothing, svg } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { relFor } from './internal/rel'
import {
  SRDTOWN_STAMP_MARK,
  SRDTOWN_STAMP_MARK_VIEWBOX,
  SRDTOWN_STAMP_NAME,
  SRDTOWN_STAMP_VIEWBOX
} from './internal/srdtown-stamp-art'

/** Where the stamp links unless `href` says otherwise. */
export const SRDTOWN_HREF = 'https://srd.town'

/** The stamp's accessible name. */
export const SRDTOWN_LABEL = 'SRD.town'

export class StSrdTownStamp extends StElement {
  static override styles: CSSResultGroup = css`
    :host {
      display: inline-block;
      block-size: 2em;
      color: inherit;
      line-height: 0;
    }
    :host([hidden]) {
      display: none;
    }
    a {
      display: inline-block;
      block-size: 100%;
      color: inherit;
    }
    a:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 2px;
    }
    svg {
      display: block;
      block-size: 100%;
      inline-size: auto;
    }
  `

  static override properties: PropertyDeclarations = {
    href: { type: String },
    target: { type: String },
    markOnly: { type: Boolean, attribute: 'mark-only', reflect: true }
  }

  declare href: string
  /** Where the link opens, such as `_blank` on a screen a click must not leave. */
  declare target: string | undefined
  /** Shows only the book-town mark, without "SRD.town". */
  declare markOnly: boolean

  constructor() {
    super()
    this.href = SRDTOWN_HREF
    this.markOnly = false
  }

  protected override render(): TemplateResult {
    return html`<a
      part="link"
      href=${this.href}
      target=${this.target ?? nothing}
      rel=${relFor(undefined, this.target) ?? nothing}
      aria-label=${SRDTOWN_LABEL}
      ><svg
        part="stamp"
        viewBox=${this.markOnly ? SRDTOWN_STAMP_MARK_VIEWBOX : SRDTOWN_STAMP_VIEWBOX}
        fill="currentColor"
        fill-rule="evenodd"
        aria-hidden="true"
        focusable="false"
      >
        <path d=${SRDTOWN_STAMP_MARK}></path>${this.markOnly ? nothing : svg`<path d=${SRDTOWN_STAMP_NAME}></path>`}</svg
    ></a>`
  }
}

define('st-srdtown-stamp', StSrdTownStamp)
