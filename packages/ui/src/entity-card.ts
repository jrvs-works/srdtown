// <st-entity-card>: one SRD entity in a list. Compact and header-only by
// default: the name, a kicker ("Rank 2 creature"), and chips in the `meta`
// slot. With content in the default slot the header is a button that expands
// the card to show it (nested entities render there, never as a separate
// grid); without content and with an `href`, the whole header is a link.
// Fires `st-toggle` with `{ open }`. The game fills every field; the kit
// draws them.
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define, emit, hasDefaultContent, watchChildren } from './internal/element'
import { tokens } from './internal/styles'

export class StEntityCard extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: block;
        border: var(--_border) solid var(--_line);
        border-radius: var(--_radius-lg);
        background: var(--_raised);
        color: var(--_ink);
        overflow: hidden;
      }
      :host([open]) {
        border-color: var(--_line-strong);
      }
      .head {
        display: flex;
        align-items: center;
        gap: var(--_space-3);
        inline-size: 100%;
        min-block-size: var(--_tap);
        padding: var(--_space-2) var(--_space-4);
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        text-decoration: none;
        cursor: pointer;
      }
      .head:not(.static):hover {
        background: var(--_sunken);
      }
      .head.static {
        cursor: default;
      }
      .head:focus-visible {
        outline-offset: -2px;
      }
      .title {
        display: grid;
        flex: 1;
        min-inline-size: 0;
      }
      .name {
        font: 700 var(--_text-md) / 1.25 var(--_font-display);
      }
      .kicker {
        font-size: var(--_text-sm);
        color: var(--_ink-subtle);
      }
      .meta {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--_space-1);
      }
      .chevron {
        flex: none;
        inline-size: 0.6rem;
        block-size: 0.6rem;
        border-inline-end: 2px solid currentColor;
        border-block-end: 2px solid currentColor;
        rotate: 45deg;
        translate: 0 -2px;
        color: var(--_ink-subtle);
        transition: rotate var(--_motion);
      }
      :host([open]) .chevron {
        rotate: 225deg;
        translate: 0 2px;
      }
      .body {
        padding: var(--_space-3) var(--_space-4) var(--_space-4);
        border-block-start: var(--_border) solid var(--_line);
      }
      .body[hidden] {
        display: none;
      }
      .open-link {
        display: inline-block;
        margin-block-start: var(--_space-3);
        color: var(--_brand);
        font-weight: 600;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    name: { type: String },
    kicker: { type: String },
    href: { type: String },
    open: { type: Boolean, reflect: true },
    linkLabel: { type: String, attribute: 'link-label' },
    expandable: { type: Boolean, reflect: true }
  }

  declare name: string
  /** What it is, under the name: "Rank 2 creature", "Calling". */
  declare kicker: string | undefined
  /** The entity's own page, by slug: `/callings/tinker/`. */
  declare href: string | undefined
  declare open: boolean
  /** The expanded card's link to the entity's page. Defaults to "Open page". */
  declare linkLabel: string
  /**
   * Whether the header expands the card. Set from the default slot (true once
   * it has content); set the attribute in server-rendered markup so the first
   * paint matches.
   */
  declare expandable: boolean

  constructor() {
    super()
    this.name = ''
    this.open = false
    this.linkLabel = 'Open page'
    this.expandable = false
  }

  /** Expands, collapses (`force`) or flips the card, firing `st-toggle` when that changes it. */
  toggle(force?: boolean): void {
    const next = force ?? !this.open
    if (next === this.open || !this.expandable) return
    this.open = next
    emit(this, 'st-toggle', { open: next }, false, false)
  }

  #stop: (() => void) | undefined

  override connectedCallback(): void {
    super.connectedCallback()
    this.#stop = watchChildren(this, () => {
      this.expandable = hasDefaultContent(this)
    })
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#stop?.()
  }

  protected override render(): TemplateResult {
    const title = html`<span class="title"
        ><span class="name" part="name">${this.name}</span>${
          this.kicker ? html`<span class="kicker" part="kicker">${this.kicker}</span>` : nothing
        }</span
      ><span class="meta" part="meta"><slot name="meta"></slot></span>`
    // Content: a button that expands the card. No content: a link to the
    // entity's page, or, with no page either, a plain header.
    const head = this.expandable
      ? html`<button
          class="head"
          part="head"
          type="button"
          aria-expanded=${String(this.open)}
          aria-controls="body"
          @click=${() => this.toggle()}
        >${title}<span class="chevron" aria-hidden="true"></span></button>`
      : this.href
        ? html`<a class="head" part="head" href=${this.href}>${title}</a>`
        : html`<div class="head static" part="head">${title}</div>`
    return html`${head}<div id="body" class="body" part="body" ?hidden=${!(this.expandable && this.open)}>
        <slot></slot>
        ${this.href ? html`<a class="open-link" href=${this.href}>${this.linkLabel}</a>` : nothing}
      </div>`
  }
}

define('st-entity-card', StEntityCard)
