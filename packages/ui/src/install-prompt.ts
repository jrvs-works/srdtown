// <st-install-prompt>: an "Install app" button that exists only while the
// browser offers to install the site (Chromium's beforeinstallprompt). It
// stays hidden in browsers that never offer, once installed, and when the
// site already runs as an app. Its label is its content.
//
// `native` keeps the site's own button: write it as the element's child and
// the element draws nothing of its own, only shows it while there is an offer
// and spends the offer when it is pressed. A site that loads this module only
// once the browser has offered (so pages that are never offered fetch
// nothing) calls `preventDefault()` in its own listener (keeping the
// browser's own banner shut) and hands the event to `holdInstallOffer`. Until the
// element is defined its child shows, so such a site hides it in its own
// stylesheet (`st-install-prompt[native]:not([available]) { display: none }`).
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define, emit } from './internal/element'
import { tokens } from './internal/styles'

/** Chromium's event; not in TypeScript's DOM library. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>
}

export type StInstallEvent = CustomEvent<{ readonly outcome: 'accepted' | 'dismissed' }>

// The browser fires beforeinstallprompt once per page load, often before a
// lazily loaded element connects, so the offer is caught when this module
// loads and every element reads it from here.
let offer: BeforeInstallPromptEvent | undefined
/** Offers already prompted or overtaken by an install: never held again. */
const spent = new WeakSet<Event>()
const watchers = new Set<() => void>()
const announce = (): void => {
  for (const watcher of watchers) watcher()
}

/**
 * Holds the browser's install offer (`beforeinstallprompt`) for every
 * <st-install-prompt> on the page, as the module does for an offer made after
 * it loads. For a site that catches the event itself, before this loads.
 */
export function holdInstallOffer(event: Event): void {
  if (spent.has(event) || matchMedia('(display-mode: standalone)').matches) return
  event.preventDefault()
  offer = event as BeforeInstallPromptEvent
  announce()
}

if (typeof window !== 'undefined' && typeof addEventListener === 'function') {
  addEventListener('beforeinstallprompt', holdInstallOffer)
  addEventListener('appinstalled', () => {
    if (offer !== undefined) spent.add(offer)
    offer = undefined
    announce()
  })
}

export class StInstallPrompt extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: inline-flex;
      }
      :host(:not([available])) {
        display: none;
      }
      button {
        min-block-size: var(--_tap);
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-decoration: underline;
        text-underline-offset: 0.15em;
        cursor: pointer;
      }
      button[aria-disabled='true'] {
        cursor: default;
        opacity: 0.7;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    available: { type: Boolean, reflect: true },
    native: { type: Boolean, reflect: true },
    busy: { state: true }
  }

  /** True while the browser has an install offer to show. */
  declare available: boolean
  /** The site's own button, its child, is the control. Set it in the markup; it is not meant to change. */
  declare native: boolean
  declare busy: boolean

  #standalone: MediaQueryList | undefined

  readonly #sync = (): void => {
    this.available = offer !== undefined && this.#standalone?.matches !== true
  }

  readonly #modeChange = (): void => {
    if (this.#standalone?.matches) offer = undefined
    announce()
  }

  constructor() {
    super()
    this.available = false
    this.native = false
    this.busy = false
    // A native element's control is the site's button: a press on it installs.
    this.addEventListener('click', event => {
      // The site may stop the press in its own listener, or disable its button.
      if (!this.native || event.defaultPrevented) return
      // The site's control in this element's own tree (a kit st-button's real
      // button is in its shadow root, so the st-button is what is found).
      const control = event
        .composedPath()
        .find(
          (node): node is HTMLElement =>
            node instanceof HTMLElement &&
            node !== this &&
            this.contains(node) &&
            node.matches('button, st-button, [role="button"]')
        )
      if (control !== undefined && control.getAttribute('aria-disabled') !== 'true')
        void this.#install(control)
    })
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.#standalone = matchMedia('(display-mode: standalone)')
    this.#standalone.addEventListener('change', this.#modeChange)
    watchers.add(this.#sync)
    this.#sync()
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    watchers.delete(this.#sync)
    this.#standalone?.removeEventListener('change', this.#modeChange)
  }

  async #install(control?: HTMLElement): Promise<void> {
    const asked = offer
    if (asked === undefined || this.busy) return
    // An offer prompts once.
    offer = undefined
    spent.add(asked)
    this.busy = true
    const disabled = control?.getAttribute('aria-disabled') ?? null
    control?.setAttribute('aria-disabled', 'true')
    try {
      await asked.prompt()
      const { outcome } = await asked.userChoice
      emit(this, 'st-install', { outcome })
    } catch {
      // The prompt could not be shown; the browser's own install menu still works.
    } finally {
      this.busy = false
      if (disabled === null) control?.removeAttribute('aria-disabled')
      else control?.setAttribute('aria-disabled', disabled)
      // Hidden until the browser offers again, so the button never does nothing.
      announce()
    }
  }

  protected override render(): TemplateResult {
    if (this.native) return html`<slot></slot>`
    return html`<button
      type="button"
      part="control"
      aria-disabled=${this.busy ? 'true' : 'false'}
      @click=${() => void this.#install()}
    ><slot>Install app</slot></button>`
  }
}

define('st-install-prompt', StInstallPrompt)
