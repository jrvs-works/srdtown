// <st-account-menu>: the header's account control. Signed out (no `name`) it
// is a sign-in link to `sign-in-href`; signed in it is a button with the
// player's avatar and name that discloses a panel of the site's links (the
// default slot) and a sign-out button. `unavailable` says sign-in is down
// instead of offering a link that fails. Identity is per site: the site
// passes in who is signed in; the element stores nothing.
//
// The sign-in link's words can be the site's own markup in the `sign-in`
// slot. Sign-out POSTs to `sign-out-href` unless a listener cancels the
// `st-sign-out` event it fires first (a site that signs out with fetch and
// stays on the page). Parts: control, avatar, initial, name, panel, sign-out,
// unavailable.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, PropertyValues, TemplateResult } from 'lit'
import { StElement, define, emit } from './internal/element'
import { control, tokens } from './internal/styles'

export class StAccountMenu extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    control,
    css`
      :host {
        position: relative;
        display: inline-block;
      }
      .control {
        min-block-size: 2.5rem;
        padding-inline: var(--_space-2) var(--_space-3);
        font-size: var(--_text-sm);
      }
      .avatar {
        inline-size: 1.75rem;
        block-size: 1.75rem;
        border-radius: 50%;
        object-fit: cover;
        background: var(--_sunken);
      }
      .initial {
        display: inline-grid;
        place-items: center;
        inline-size: 1.75rem;
        block-size: 1.75rem;
        border-radius: 50%;
        background: var(--_brand);
        color: var(--_on-brand);
        font-weight: 700;
      }
      .name {
        max-inline-size: 10rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .panel {
        position: absolute;
        inset-inline-end: 0;
        inset-block-start: calc(100% + var(--_space-1));
        z-index: 40;
        display: grid;
        gap: var(--_space-1);
        min-inline-size: 13rem;
        padding: var(--_space-2);
        border: var(--_border) solid var(--_line);
        border-radius: var(--_radius-lg);
        background: var(--_raised);
        box-shadow: var(--_shadow);
      }
      .panel[hidden] {
        display: none;
      }
      ::slotted(a),
      .signout {
        display: flex;
        align-items: center;
        min-block-size: var(--_tap);
        padding: 0 var(--_space-3);
        border: 0;
        border-radius: var(--_radius);
        background: none;
        color: var(--_ink);
        font: var(--_text-sm) / 1.3 var(--_font-body);
        text-align: start;
        text-decoration: none;
        cursor: pointer;
      }
      ::slotted(a:hover),
      .signout:hover {
        background: var(--_sunken);
      }
      form {
        display: contents;
      }
      .signout {
        inline-size: 100%;
        border-block-start: var(--_border) solid var(--_line);
        border-radius: 0 0 var(--_radius) var(--_radius);
      }
      .unavailable {
        font-size: var(--_text-sm);
        color: var(--_ink-subtle);
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    name: { type: String },
    avatar: { type: String },
    signInHref: { type: String, attribute: 'sign-in-href' },
    signInLabel: { type: String, attribute: 'sign-in-label' },
    signOutHref: { type: String, attribute: 'sign-out-href' },
    signOutLabel: { type: String, attribute: 'sign-out-label' },
    unavailable: { type: Boolean, reflect: true },
    unavailableLabel: { type: String, attribute: 'unavailable-label' },
    open: { type: Boolean, reflect: true }
  }

  /** The signed-in player's display name. Unset: signed out. */
  declare name: string | undefined
  /** The player's avatar URL (their Discord avatar). */
  declare avatar: string | undefined
  /** Where signing in starts. Defaults to `/auth/sign-in`. */
  declare signInHref: string
  /** Defaults to "Sign in". */
  declare signInLabel: string
  /** Where sign-out POSTs. Defaults to `/auth/sign-out`. */
  declare signOutHref: string
  /** Defaults to "Sign out". */
  declare signOutLabel: string
  /** Sign-in is down: say so rather than link to it. */
  declare unavailable: boolean
  /** Said while sign-in is down. Defaults to "Sign-in unavailable". */
  declare unavailableLabel: string
  declare open: boolean

  readonly #outside = (event: Event): void => {
    if (!event.composedPath().includes(this)) this.open = false
  }

  constructor() {
    super()
    this.signInHref = '/auth/sign-in'
    this.signInLabel = 'Sign in'
    this.signOutHref = '/auth/sign-out'
    this.signOutLabel = 'Sign out'
    this.unavailable = false
    this.unavailableLabel = 'Sign-in unavailable'
    this.open = false
    this.addEventListener('keydown', event => {
      if (event.key === 'Escape' && this.open) {
        // So a dialog around it stays open.
        event.preventDefault()
        event.stopPropagation()
        this.open = false
        this.renderRoot.querySelector<HTMLElement>('.control')?.focus()
      }
    })
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // Moved while open: listen for outside clicks again.
    if (this.open) document.addEventListener('click', this.#outside)
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    document.removeEventListener('click', this.#outside)
  }

  protected override updated(changed: PropertyValues<this>): void {
    if (!changed.has('open')) return
    if (this.open) document.addEventListener('click', this.#outside)
    else document.removeEventListener('click', this.#outside)
  }

  /** Fires `st-sign-out`; a listener that cancels it signs out itself, and the form stays put. */
  #signOut(event: SubmitEvent): void {
    if (emit(this, 'st-sign-out', {}, true)) return
    event.preventDefault()
    this.open = false
  }

  protected override render(): TemplateResult {
    if (this.name === undefined || this.name === '') {
      if (this.unavailable) {
        return html`<span class="unavailable" part="unavailable">${this.unavailableLabel}</span>`
      }
      return html`<a class="control" part="control" href=${this.signInHref}
        ><slot name="sign-in">${this.signInLabel}</slot></a
      >`
    }
    const face = this.avatar
      ? html`<img class="avatar" part="avatar" src=${this.avatar} alt="" width="28" height="28" />`
      : html`<span class="initial" part="initial" aria-hidden="true">${([...this.name][0] ?? '').toUpperCase()}</span>`
    return html`<button
        class="control"
        part="control"
        type="button"
        aria-expanded=${String(this.open)}
        aria-controls="panel"
        @click=${() => {
          this.open = !this.open
        }}
      >
        ${face}<span class="name" part="name">${this.name}</span>
      </button>
      <div id="panel" class="panel" part="panel" ?hidden=${!this.open}>
        <slot></slot>
        <form method="post" action=${this.signOutHref} @submit=${this.#signOut}>
          <button class="signout" part="sign-out" type="submit">${this.signOutLabel}</button>
        </form>
      </div>`
  }
}

define('st-account-menu', StAccountMenu)
