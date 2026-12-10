// <st-state>: what a page or panel shows instead of content: nothing yet,
// still loading, not found, offline, or sign-in unavailable. Each kind has
// plain default words; set `heading` and `message` (or the default slot) for
// the site's own, and put buttons or links in the `actions` slot.
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

export type StateKind = 'empty' | 'loading' | 'not-found' | 'offline' | 'sign-in-unavailable'

/** The default heading and message for each kind. Sites may override both. */
export const STATE_COPY: Readonly<
  Record<StateKind, { readonly heading: string; readonly message: string }>
> = {
  empty: {
    heading: 'Nothing here yet',
    message: 'When there is something to show, it will appear here.'
  },
  loading: { heading: 'Loading', message: '' },
  'not-found': { heading: 'Page not found', message: 'This page does not exist, or it has moved.' },
  offline: {
    heading: 'You are offline',
    message: 'Pages you have opened before still work. Reconnect to load this one.'
  },
  'sign-in-unavailable': {
    heading: 'Sign-in is unavailable',
    message: 'Signing in is not working right now. Everything else on the site still works.'
  }
}

export class StState extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: grid;
        justify-items: center;
        gap: var(--_space-2);
        padding: var(--_space-6) var(--_space-4);
        text-align: center;
        color: var(--_ink-muted);
      }
      :host([compact]) {
        padding: var(--_space-4);
      }
      .status {
        display: grid;
        justify-items: center;
        gap: var(--_space-2);
      }
      h2 {
        margin: 0;
        font: 700 var(--_text-lg) / 1.25 var(--_font-display);
        color: var(--_ink);
      }
      p {
        margin: 0;
        max-inline-size: 36rem;
      }
      .spinner {
        inline-size: 2rem;
        block-size: 2rem;
        border: 3px solid var(--_line);
        border-block-start-color: var(--_brand);
        border-radius: 50%;
        animation: spin 800ms linear infinite;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: var(--_space-2);
        margin-block-start: var(--_space-2);
      }
      @keyframes spin {
        to {
          transform: rotate(1turn);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .spinner {
          animation-duration: 3s;
        }
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    kind: { type: String, reflect: true },
    heading: { type: String },
    message: { type: String },
    compact: { type: Boolean, reflect: true }
  }

  declare kind: StateKind
  declare heading: string | undefined
  declare message: string | undefined
  /** Less padding, for a state inside a panel rather than a page. */
  declare compact: boolean

  constructor() {
    super()
    this.kind = 'empty'
    this.compact = false
  }

  protected override render(): TemplateResult {
    const copy = STATE_COPY[this.kind] ?? STATE_COPY.empty
    const heading = this.heading ?? copy.heading
    const message = this.message ?? copy.message
    const loading = this.kind === 'loading'
    return html`<div
        role=${loading ? 'status' : nothing}
        aria-live=${loading ? 'polite' : nothing}
        class="status"
      >
        ${loading ? html`<span class="spinner" part="spinner" aria-hidden="true"></span>` : nothing}
        <h2 part="heading">${heading}</h2>
        ${message ? html`<p part="message">${message}</p>` : nothing}
      </div>
      <slot></slot>
      <div class="actions" part="actions"><slot name="actions"></slot></div>`
  }
}

define('st-state', StState)
