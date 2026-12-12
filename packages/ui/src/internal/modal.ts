// What a native <st-dialog> does around the site's own <dialog>: lock the
// page's scroll while a modal is open, keep the page's <st-toaster> usable
// (a modal makes everything outside it inert, so the toaster moves into the
// top modal and back), find where focus starts, and keep focus inside a
// contained one. Not a public entry.

/** The open modals, oldest first: the last is the one in front. */
const modals: HTMLDialogElement[] = []

/** Where the toaster lived before a modal took it in. */
let toasterHome: { parent: Node; next: Node | null } | undefined
/** The toaster a modal holds: kept here, as a modal leaving the page takes it out with it. */
let adopted: Element | undefined

/** Undoes the scroll lock, while one is held. */
let unlock: (() => void) | undefined

/** A modal opened: it is now in front. */
export function modalOpened(dialog: HTMLDialogElement): void {
  if (!modals.includes(dialog)) modals.push(dialog)
  if (unlock === undefined) unlock = lockScroll()
  adoptToaster()
}

/** A modal closed (or left the page): the one behind it is in front again. */
export function modalClosed(dialog: HTMLDialogElement): void {
  const at = modals.indexOf(dialog)
  if (at === -1) return
  modals.splice(at, 1)
  if (modals.length === 0) {
    unlock?.()
    unlock = undefined
  }
  adoptToaster()
}

/** The toaster a modal holds, if one does: post there, even while that modal leaves the page. */
export function heldToaster(): Element | undefined {
  return adopted
}

/** Before a post: if the site re-rendered the modal's content and took the toaster out with it, put it back. */
export function restoreToaster(): void {
  if (adopted === undefined || adopted.isConnected) return
  const front = modals.at(-1)
  if (front?.isConnected) {
    front.append(adopted)
    return
  }
  // The modal itself is gone too (its going not yet seen): back home for now.
  const home = toasterHome?.parent.isConnected ? toasterHome.parent : document.body
  home.appendChild(adopted)
}

function adoptToaster(): void {
  // Only a toaster that stands straight in <body> (as `toast()` puts one) is
  // moved: one a framework renders in its own tree stays where it put it.
  const found = document.querySelector('body > st-toaster')
  const toaster = adopted ?? found
  if (toaster === null) return
  const front = modals.at(-1)
  if (front !== undefined) {
    if (toasterHome === undefined && toaster.parentNode !== null) {
      toasterHome = { parent: toaster.parentNode, next: toaster.nextSibling }
    }
    adopted = toaster
    if (toaster.parentNode !== front) front.append(toaster)
    return
  }
  const home = toasterHome
  toasterHome = undefined
  adopted = undefined
  if (home === undefined) return
  const parent = home.parent.isConnected ? home.parent : document.body
  const next = home.next !== null && home.next.parentNode === parent ? home.next : null
  parent.insertBefore(toaster, next)
}

/** Puts a new toaster on the page: in the modal in front, if one is open, so it can be used. */
export function placeToaster(toaster: Element): void {
  const front = modals.at(-1)
  if (front === undefined || adopted !== undefined) {
    document.body.append(toaster)
    return
  }
  toasterHome = { parent: document.body, next: null }
  adopted = toaster
  front.append(toaster)
}

/**
 * Stops the page scrolling behind a modal without making a new scroll box (a
 * `position: sticky` bar inside one comes unstuck behind the modal). <html>
 * is always locked, so the viewport is held whatever the page's CSS. <body>:
 *
 * - Where its clipping overflow was the viewport's (<html> visible, neither
 *   contained), it is set visible while locked: <html> now clips the
 *   viewport, and a clipping <body> under it would be a scroll box.
 * - Where it is a scroll box already (its overflow its own), it is locked too.
 * - Otherwise it is left alone.
 *
 * Where a locked scroller's scrollbar takes room (the viewport's, or
 * <body>'s own), a stable gutter keeps its place so nothing shifts.
 */
function lockScroll(): () => void {
  const html = document.documentElement
  const { body } = document
  const handed =
    !overflows(html, CLIPS) && overflows(body, CLIPS) && !contained(html) && !contained(body)
  const own = !handed && overflows(body, SCROLLS)
  const set: (readonly [HTMLElement, string])[] = [[html, 'hidden']]
  if (handed) set.push([body, 'visible'])
  if (own) set.push([body, 'hidden'])
  const was = set.map(([element]) => [element.style.overflowX, element.style.overflowY] as const)
  const gutters: (readonly [HTMLElement, string, string])[] = []
  const stable = typeof CSS !== 'undefined' && CSS.supports?.('scrollbar-gutter', 'stable')
  const keep = (element: HTMLElement): void => {
    const value = getComputedStyle(element).scrollbarGutter.includes('both-edges')
      ? 'stable both-edges'
      : 'stable'
    gutters.push([element, element.style.scrollbarGutter, value])
    element.style.scrollbarGutter = value
  }
  if (stable && window.innerWidth - html.clientWidth > 0) keep(html)
  if (stable && own && ownScrollbar(body) > 1) keep(body)
  for (const [element, value] of set) {
    element.style.overflowX = value
    element.style.overflowY = value
  }
  return () => {
    // Put back only what the lock still holds: a change the site made meanwhile stays.
    for (const [element, before, value] of gutters) {
      if (element.style.scrollbarGutter === value) element.style.scrollbarGutter = before
    }
    set.forEach(([element, value], at) => {
      const [x, y] = was[at] ?? ['', '']
      if (element.style.overflowX === value) element.style.overflowX = x
      if (element.style.overflowY === value) element.style.overflowY = y
    })
  }
}

const TABBABLE = [
  'a[href]',
  'area[href]',
  'button:not(:disabled)',
  'input:not(:disabled):not([type="hidden"])',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  'iframe',
  'audio[controls]',
  'video[controls]',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not(:disabled)'
].join(',')

/**
 * The elements in `root` a Tab press reaches, in order (none inert, hidden or
 * tabindex -1), looking into open shadow roots, so a kit button's own
 * <button> counts where its host stands.
 */
export function tabbables(root: Element | ShadowRoot, inert = false): HTMLElement[] {
  const found: HTMLElement[] = []
  for (const element of root.querySelectorAll<HTMLElement>('*')) {
    // Inert where it stands, or inside a host that is (`closest` stops at a shadow root).
    const blocked = inert || element.closest('[inert]') !== null
    if (
      !blocked &&
      element.matches(TABBABLE) &&
      element.tabIndex >= 0 &&
      (typeof element.checkVisibility !== 'function' ||
        element.checkVisibility({ visibilityProperty: true })) &&
      !uncheckedInGroup(element)
    ) {
      found.push(element)
    }
    if (element.shadowRoot !== null) found.push(...tabbables(element.shadowRoot, blocked))
  }
  return found
}

/** A radio Tab skips: an unchecked one in a group with a checked one, or not the first of a group with none. */
function uncheckedInGroup(element: HTMLElement): boolean {
  if (!(element instanceof HTMLInputElement) || element.type !== 'radio' || element.checked)
    return false
  if (element.name === '') return false
  const scope = element.form ?? element.getRootNode()
  if (
    !(scope instanceof HTMLFormElement || scope instanceof Document || scope instanceof ShadowRoot)
  )
    return false
  // A group is one name within one form (or among the radios in no form).
  // Tab stops on its checked radio, or on its first when none is.
  const group = [...scope.querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter(
    radio => radio.name === element.name && radio.form === element.form
  )
  return group.some(radio => radio.checked) || group[0] !== element
}

/** Whether `node` is in `root`, looking out through shadow roots. */
export function within(root: Node, node: Node | null): boolean {
  let at: Node | null = node
  while (at !== null) {
    if (root.contains(at)) return true
    const top = at.getRootNode()
    at = top instanceof ShadowRoot ? top.host : null
  }
  return false
}

/** The element with focus, looking through shadow roots. */
export function deepActive(): Element | null {
  let active = document.activeElement
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement
  return active
}

/** Overflow values that clip (anything but visible), and those that make a scroll box (not `clip`). */
const CLIPS: readonly string[] = ['hidden', 'clip', 'auto', 'scroll']
const SCROLLS: readonly string[] = ['hidden', 'auto', 'scroll']

/** Either axis of the element's overflow is one of `values` (an empty value, with no layout to read, is none). */
function overflows(element: HTMLElement, values: readonly string[]): boolean {
  const style = getComputedStyle(element)
  return values.includes(style.overflowX) || values.includes(style.overflowY)
}

/**
 * Containment that keeps <body>'s overflow from becoming the viewport's (a
 * wrong guess never loses the lock, but can cost stickiness or, for a <body>
 * that scrolls itself, its scroll position while a modal is open):
 * any `contain`, a sized container query box (`container-type`
 * size or inline-size; scroll-state and anchored contain nothing) or
 * skipped content (`content-visibility`), as Chromium treats them.
 */
function contained(element: HTMLElement): boolean {
  const style = getComputedStyle(element)
  const set = (value: string | undefined, none: string): boolean =>
    value !== undefined && value !== '' && value !== none
  return (
    set(style.contain, 'none') ||
    /size/.test(style.containerType ?? '') ||
    set(style.contentVisibility, 'visible')
  )
}

/** The width an element's own vertical scrollbar takes (a pixel or less is rounding, not a scrollbar). */
function ownScrollbar(element: HTMLElement): number {
  const style = getComputedStyle(element)
  const borders =
    (Number.parseFloat(style.borderLeftWidth) || 0) +
    (Number.parseFloat(style.borderRightWidth) || 0)
  return element.offsetWidth - element.clientWidth - borders
}
