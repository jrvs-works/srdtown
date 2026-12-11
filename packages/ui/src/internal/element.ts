// What every element shares: registration, the event helper and the base
// class that swaps a server-rendered shadow root for the live one. Not a
// public entry.
import { LitElement, unsafeCSS } from 'lit'
import type { CSSResult, CSSResultGroup } from 'lit'
import { tokens } from './styles'

/**
 * Registers a tag once. Where there is no `customElements` it does nothing;
 * server rendering works because `@lit-labs/ssr` installs one first (ssr.ts
 * imports it before any element).
 */
export function define(tag: string, element: CustomElementConstructor): void {
  if (typeof customElements === 'undefined' || customElements.get(tag) !== undefined) return
  customElements.define(tag, element)
}

/**
 * Fires a `CustomEvent` from `host`; returns false when a listener cancelled
 * it. It bubbles (and crosses shadow roots) unless `bubbles` is false: state
 * changes of one element (`st-toggle`) do not bubble, so a card's handler never
 * hears a nested card open.
 */
export function emit<T>(
  host: HTMLElement,
  type: string,
  detail: T,
  cancelable = false,
  bubbles = true
): boolean {
  return host.dispatchEvent(
    new CustomEvent(type, { detail, bubbles, composed: bubbles, cancelable })
  )
}

/**
 * The base of every `st-*` element. A server-rendered element arrives with a
 * declarative shadow root already painted; the first client render replaces
 * it in place, so there is no flash and no duplicate markup.
 */
export class StElement extends LitElement {
  static override styles: CSSResultGroup = tokens

  protected override createRenderRoot(): HTMLElement | DocumentFragment {
    this.shadowRoot?.replaceChildren()
    return super.createRenderRoot()
  }
}

/** A gap or padding step, 0 to 6, as the `gap` and `pad` attributes take it. */
export type Space = 0 | 1 | 2 | 3 | 4 | 5 | 6

/**
 * CSS that maps `attribute="0"` … `attribute="6"` on the host to `property`,
 * so spacing works from the attribute alone, server-rendered or not.
 */
export function spaceRules(attribute: string, property: string): CSSResult {
  const rules = [0, 1, 2, 3, 4, 5, 6].map(
    step =>
      `:host([${attribute}='${step}']) { ${property}: ${step === 0 ? '0' : `var(--_space-${step})`}; }`
  )
  return unsafeCSS(rules.join('\n'))
}

/**
 * Runs `update` now and whenever the host's light-DOM content changes, so an
 * element can react to what it was given without relying on `slotchange`.
 * Returns the function that stops watching.
 */
export function watchChildren(host: HTMLElement, update: () => void): () => void {
  update()
  if (typeof MutationObserver === 'undefined') return () => {}
  const observer = new MutationObserver(update)
  observer.observe(host, {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['slot']
  })
  return () => observer.disconnect()
}

/** True when the host has content for its default slot: an element or text with no `slot` attribute. */
export function hasDefaultContent(host: HTMLElement): boolean {
  return [...host.childNodes].some(node =>
    node.nodeType === 1
      ? !(node as Element).hasAttribute('slot')
      : node.nodeType === 3 && (node.textContent ?? '').trim() !== ''
  )
}

/** True when the host has an element child for the slot called `name`. */
export function hasSlotted(host: HTMLElement, name: string): boolean {
  return [...host.children].some(child => child.getAttribute('slot') === name)
}

let count = 0

/** An id no other element on the page has: `prefix-N`. */
export function nextId(prefix: string): string {
  let id: string
  do {
    count += 1
    id = `${prefix}-${count}`
  } while (typeof document !== 'undefined' && document.getElementById(id) !== null)
  return id
}
