// <st-tooltip>: a short label that shows over its content on hover and on
// keyboard focus, and hides on Escape. It also sets the text as the content's
// accessible description, so screen readers hear it without the bubble.
// Tooltips hold a few words; anything a reader needs belongs on the page.
//
// The bubble opens in the top layer (a manual popover) placed beside its
// content, so a card with `overflow: hidden` or a lower stacking context never
// clips or covers it. It opens after `delay` ms (default 200) of hover and at
// once on keyboard focus.
// Parts: tip (the bubble), arrow.
import { css, html } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

/** The gap between the content and the bubble, in pixels. */
const GAP = 6

export class StTooltip extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: inline-flex;
      }
      .tip {
        position: fixed;
        inset: auto;
        margin: 0;
        overflow: visible;
        inline-size: max-content;
        max-inline-size: 16rem;
        padding: var(--_space-1) var(--_space-2);
        border: 0;
        border-radius: var(--_radius);
        background: var(--_ink);
        color: var(--_ground);
        font: 500 var(--_text-sm) / 1.3 var(--_font-body);
        pointer-events: none;
      }
      .tip:not(:popover-open) {
        display: none;
      }
      /* Before script runs (server-rendered) the bubble shows in place. */
      :host(:not([data-live])) {
        position: relative;
      }
      :host(:not([data-live]):hover) .tip,
      :host(:not([data-live]):focus-within) .tip {
        display: block;
        position: absolute;
        inset-block-end: calc(100% + 6px);
        inset-inline-start: 50%;
        translate: -50% 0;
      }
      .arrow {
        position: absolute;
        inset-inline-start: var(--_arrow-x, 50%);
        inline-size: 8px;
        block-size: 8px;
        background: inherit;
        translate: -50% 0;
        rotate: 45deg;
      }
      .tip:not([data-side='bottom']) .arrow {
        inset-block-end: -4px;
      }
      .tip[data-side='bottom'] .arrow {
        inset-block-start: -4px;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    text: { type: String },
    placement: { type: String, reflect: true },
    delay: { type: Number }
  }

  declare text: string
  /** `top` (the default) or `bottom`; it flips when there is no room on that side. */
  declare placement: 'top' | 'bottom'
  /** How long a hover waits before the bubble opens, in milliseconds. */
  declare delay: number

  #timer: ReturnType<typeof setTimeout> | undefined
  #open = false

  constructor() {
    super()
    this.text = ''
    this.placement = 'top'
    this.delay = 200
    this.addEventListener('pointerenter', () => this.#soon())
    this.addEventListener('pointerleave', () => {
      // A bubble opened by keyboard focus stays while that focus does.
      if (!this.matches(':focus-within') || this.querySelector(':focus-visible') === null) {
        this.#hide()
      }
    })
    this.addEventListener('focusin', event => {
      if ((event.target as Element | null)?.matches?.(':focus-visible') !== false) this.#show()
    })
    this.addEventListener('focusout', () => this.#hide())
    this.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return
      // Taken when it was showing: a dialog around it does not close on the same press.
      if (this.#open) event.preventDefault()
      // Hidden, or kept from showing if it was about to.
      this.#hide()
    })
  }

  override connectedCallback(): void {
    super.connectedCallback()
    if (typeof HTMLElement.prototype.showPopover === 'function') this.dataset.live = ''
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#hide()
  }

  protected override updated(): void {
    this.#describe()
    if (!this.#open) return
    const tip = this.#tip
    if (!this.text || tip === null) this.#hide()
    else this.#place(tip)
  }

  /** While open, the bubble follows its content through scrolls and resizes. */
  readonly #follow = (): void => {
    const tip = this.#tip
    if (this.#open && tip !== null) this.#place(tip)
  }

  get #tip(): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>('.tip')
  }

  #soon(): void {
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => this.#show(), this.delay)
  }

  #show(): void {
    clearTimeout(this.#timer)
    const tip = this.#tip
    if (!this.text || tip === null || typeof tip.showPopover !== 'function') return
    if (!this.#open) {
      tip.showPopover()
      window.addEventListener('scroll', this.#follow, { capture: true, passive: true })
      window.addEventListener('resize', this.#follow, { passive: true })
    }
    this.#open = true
    this.#place(tip)
  }

  #hide(): void {
    clearTimeout(this.#timer)
    const tip = this.#tip
    if (!this.#open) return
    this.#open = false
    window.removeEventListener('scroll', this.#follow, { capture: true })
    window.removeEventListener('resize', this.#follow)
    tip?.hidePopover()
  }

  /** Puts the bubble over (or under) the content, inside the viewport. */
  #place(tip: HTMLElement): void {
    const anchor = (this.firstElementChild ?? this).getBoundingClientRect()
    const box = tip.getBoundingClientRect()
    const roomAbove = anchor.top - GAP
    const roomBelow = window.innerHeight - anchor.bottom - GAP
    const below =
      this.placement === 'bottom'
        ? roomBelow >= box.height || roomBelow > roomAbove
        : roomAbove < box.height && roomBelow > roomAbove
    const top = below ? anchor.bottom + GAP : anchor.top - GAP - box.height
    const centre = anchor.left + anchor.width / 2
    const left = Math.min(
      Math.max(GAP, centre - box.width / 2),
      window.innerWidth - GAP - box.width
    )
    tip.dataset.side = below ? 'bottom' : 'top'
    tip.style.top = `${Math.round(top)}px`
    tip.style.left = `${Math.round(Math.max(GAP, left))}px`
    const arrow = Math.min(Math.max(centre - Math.max(GAP, left), 8), box.width - 8)
    tip.style.setProperty('--_arrow-x', `${Math.round(arrow)}px`)
  }

  #described: Element | undefined

  #describe(): void {
    const target = this.firstElementChild ?? undefined
    if (this.#described !== undefined && this.#described !== target) {
      this.#described.removeAttribute('aria-description')
    }
    this.#described = target
    if (target === undefined) return
    if (this.text) target.setAttribute('aria-description', this.text)
    else target.removeAttribute('aria-description')
  }

  protected override render(): TemplateResult {
    return html`<slot @slotchange=${this.#describe}></slot><span
        class="tip"
        part="tip"
        popover="manual"
        aria-hidden="true"
        >${this.text}<span class="arrow" part="arrow"></span
      ></span>`
  }
}

define('st-tooltip', StTooltip)
