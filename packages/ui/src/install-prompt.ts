// <st-install-prompt>: an "Install app" button that exists only while the
// browser offers to install the site (Chromium's beforeinstallprompt). It
// stays hidden in browsers that never offer, once installed, and when the
// site already runs as an app. Its label is its content.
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
const watchers = new Set<() => void>()
const announce = (): void => {
  for (const watcher of watchers) watcher()
}

if (typeof window !== 'undefined' && typeof addEventListener === 'function') {
  addEventListener('beforeinstallprompt', event => {
    if (matchMedia('(display-mode: standalone)').matches) return
    event.preventDefault()
    offer = event as BeforeInstallPromptEvent
    announce()
  })
  addEventListener('appinstalled', () => {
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
    busy: { state: true }
  }

  /** True while the browser has an install offer to show. */
  declare available: boolean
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
    this.busy = false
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

  async #install(): Promise<void> {
    const asked = offer
    if (asked === undefined || this.busy) return
    // An offer prompts once.
    offer = undefined
    this.busy = true
    try {
      await asked.prompt()
      const { outcome } = await asked.userChoice
      emit(this, 'st-install', { outcome })
    } catch {
      // The prompt could not be shown; the browser's own install menu still works.
    } finally {
      this.busy = false
      // Hidden until the browser offers again, so the button never does nothing.
      announce()
    }
  }

  protected override render(): TemplateResult {
    return html`<button
      type="button"
      part="control"
      aria-disabled=${this.busy ? 'true' : 'false'}
      @click=${() => void this.#install()}
    ><slot>Install app</slot></button>`
  }
}

define('st-install-prompt', StInstallPrompt)
