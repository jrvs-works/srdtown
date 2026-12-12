// <st-footer>: the site footer. The site's links go in the default slot, its
// small print (licence, attribution) in the `note` slot, and the stamps, which
// always include the SRD.town and JRVS.works stamps, sit at the end of the links' row
// (the note's, when there are no links), no taller than a link, so they add no height.
// A site whose dice roll through RANDSUM adds the Rolls by RANDSUM stamp from
// @randsum/ui to the `stamps` slot, which comes first: Rolls by RANDSUM, SRD.town,
// then JRVS.works.
//
//   <st-footer>
//     <a href="/about/">About</a>
//     <p slot="note">…licence line…</p>
//     <randsum-rolls-by slot="stamps"></randsum-rolls-by>
//   </st-footer>
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define, hasDefaultContent, hasSlotted, watchChildren } from './internal/element'
import { tokens } from './internal/styles'
import type { StampVariant } from './jrvs-works-stamp'
import './jrvs-works-stamp'
import './srdtown-stamp'

export class StFooter extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: block;
        border-block-start: var(--_border) solid var(--_line);
        background: var(--_sunken);
        color: var(--_ink-muted);
        font: var(--_text-sm) / 1.5 var(--_font-body);
      }
      /* One wrapping row: the stamps follow the links and wrap under them only when both don't fit. */
      footer {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        column-gap: var(--_space-4);
        inline-size: min(100% - 2 * var(--_space-4), var(--st-footer-width, 72rem));
        margin-inline: auto;
        padding-block: var(--_space-4);
      }
      nav {
        flex: 1 1 auto;
      }
      .stamps {
        margin-inline-start: auto;
      }
      .note {
        flex: 1 0 100%;
        order: 1;
        padding-block-start: var(--_space-2);
      }
      .note[hidden] {
        display: none;
      }
      /* No links: the note takes the links' place, beside the stamps. */
      footer:has(nav[hidden]) .note {
        flex: 1 1 auto;
        order: -1;
        padding-block-start: 0;
      }
      nav {
        display: flex;
        flex-wrap: wrap;
        gap: var(--_space-1) var(--_space-4);
      }
      nav[hidden] {
        display: none;
      }
      ::slotted(a) {
        display: inline-flex;
        align-items: center;
        min-block-size: var(--_tap);
        color: var(--_ink);
        text-decoration: none;
      }
      ::slotted(a:hover) {
        text-decoration: underline;
      }
      .note ::slotted(*) {
        margin: 0;
      }
      .stamps {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--_space-4);
        color: var(--_ink);
      }
      /* Font size, not a size on ::slotted, so it reaches a stamp inside an Astro slot holder too: em-sized stamps are 1.5rem tall, under a link's tap height. */
      .stamps {
        font-size: 1rem;
      }
      st-srdtown-stamp,
      st-jrvs-works-stamp {
        block-size: 1.5rem;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    label: { type: String },
    stamp: { type: String },
    stampTarget: { type: String, attribute: 'stamp-target' },
    hasLinks: { state: true },
    hasNote: { state: true }
  }

  /** The links' accessible name. Defaults to "Site". */
  declare label: string
  /** The JRVS.works stamp's finish: `framed` (the default) or `open`. The SRD.town stamp is always framed. */
  declare stamp: StampVariant
  /** Where the SRD.town and JRVS.works stamps open, such as `_blank` on a screen a click must not leave. */
  declare stampTarget: string | undefined
  declare hasLinks: boolean
  declare hasNote: boolean

  constructor() {
    super()
    this.label = 'Site'
    this.stamp = 'framed'
    // Shown until the client finds none, so a server-rendered footer shows them.
    this.hasLinks = true
    this.hasNote = true
  }

  #stop: (() => void) | undefined

  override connectedCallback(): void {
    super.connectedCallback()
    this.#stop = watchChildren(this, () => {
      this.hasLinks = hasDefaultContent(this)
      this.hasNote = hasSlotted(this, 'note')
    })
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#stop?.()
  }

  protected override render(): TemplateResult {
    return html`<footer part="footer">
      <nav part="links" aria-label=${this.label} ?hidden=${!this.hasLinks}>
        <slot></slot>
      </nav>
      <div class="note" part="note" ?hidden=${!this.hasNote}><slot name="note"></slot></div>
      <div class="stamps" part="stamps">
        <slot name="stamps"></slot><st-srdtown-stamp
          part="srdtown-stamp"
          target=${this.stampTarget ?? nothing}
        ></st-srdtown-stamp><st-jrvs-works-stamp
          variant=${this.stamp}
          target=${this.stampTarget ?? nothing}
        ></st-jrvs-works-stamp>
      </div>
    </footer>`
  }
}

define('st-footer', StFooter)
