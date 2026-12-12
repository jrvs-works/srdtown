// <st-inbox-item>: one thing waiting on someone, in a list of them: its state
// and where it comes from on the first line, what it is as the heading, one
// line of facts, and the buttons that act on it at the end. The buttons wrap
// under the words on a narrow screen.
//
//   <st-inbox-item heading="Mira can't make Thursday" time="12 min ago">
//     <st-status slot="status" tone="danger">On hold</st-status>
//     <span slot="source">The Hollow Crown</span>
//     4 in, 1 out.
//     <st-button slot="actions">Call it off</st-button>
//   </st-inbox-item>
//
// Put several in a `<ul role="list">` of `<li>`s, or give each `role="listitem"`.
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define, hasDefaultContent, hasSlotted, watchChildren } from './internal/element'
import { tokens } from './internal/styles'

export class StInboxItem extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: block;
        border: var(--_border) solid var(--_line);
        border-radius: var(--_radius-lg);
        background: var(--_raised);
        color: var(--_ink);
        font: var(--_text-md) / 1.45 var(--_font-body);
      }
      article {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--_space-3) var(--_space-4);
        padding: var(--_space-4);
      }
      .words {
        display: grid;
        gap: var(--_space-1);
        flex: 1 1 18rem;
        min-inline-size: 0;
      }
      .meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--_space-1) var(--_space-3);
        color: var(--_ink-muted);
        font-size: var(--_text-sm);
      }
      time {
        margin-inline-start: auto;
      }
      h3 {
        margin: 0;
        font: 700 var(--_text-md) / 1.3 var(--_font-display);
      }
      .detail {
        margin: 0;
        color: var(--_ink-muted);
        font-size: var(--_text-sm);
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: var(--_space-2);
      }
      [hidden] {
        display: none;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    heading: { type: String },
    time: { type: String },
    datetime: { type: String },
    hasDetail: { state: true },
    hasActions: { state: true }
  }

  /** What is waiting, in a few words. */
  declare heading: string
  /** When it arrived, as the site words it ("12 min ago"). */
  declare time: string | undefined
  /** The same moment as a machine-readable date, for `<time datetime>`. */
  declare datetime: string | undefined
  declare hasDetail: boolean
  declare hasActions: boolean

  constructor() {
    super()
    this.heading = ''
    // Shown until the client finds none, so a server-rendered item shows them.
    this.hasDetail = true
    this.hasActions = true
  }

  #stop: (() => void) | undefined

  override connectedCallback(): void {
    super.connectedCallback()
    this.#stop = watchChildren(this, () => {
      this.hasDetail = hasDefaultContent(this)
      this.hasActions = hasSlotted(this, 'actions')
    })
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#stop?.()
  }

  protected override render(): TemplateResult {
    return html`<article part="item">
      <div class="words">
        <div class="meta" part="meta">
          <slot name="status"></slot><slot name="source"></slot>${
            this.time === undefined
              ? nothing
              : html`<time part="time" datetime=${this.datetime ?? nothing}>${this.time}</time>`
          }
        </div>
        <h3 part="heading">${this.heading}</h3>
        <p class="detail" part="detail" ?hidden=${!this.hasDetail}><slot></slot></p>
      </div>
      <div class="actions" part="actions" ?hidden=${!this.hasActions}><slot name="actions"></slot></div>
    </article>`
  }
}

define('st-inbox-item', StInboxItem)
