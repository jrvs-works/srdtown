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

const OVERFLOWS = /auto|scroll|overlay|hidden|clip/

/**
 * Stops the page scrolling behind a modal. Where the page has a scrollbar
 * that takes room, a stable gutter keeps its place so nothing shifts.
 */
function lockScroll(): () => void {
  const html = document.documentElement
  const { body } = document
  const view = getComputedStyle(html)
  const page = getComputedStyle(body)
  // The element that scrolls: <html>, unless it clips and <body> scrolls instead.
  const htmlScrolls = OVERFLOWS.test(view.overflow + view.overflowX + view.overflowY)
  const bodyScrolls = /auto|scroll|overlay/.test(page.overflow + page.overflowX + page.overflowY)
  const locked = htmlScrolls && !bodyScrolls ? html : body
  const was = {
    gutter: html.style.scrollbarGutter,
    overflowX: locked.style.overflowX,
    overflowY: locked.style.overflowY
  }
  const inset = window.innerWidth - html.clientWidth > 0
  if (inset && typeof CSS !== 'undefined' && CSS.supports?.('scrollbar-gutter', 'stable')) {
    html.style.scrollbarGutter = view.scrollbarGutter.includes('both-edges')
      ? 'stable both-edges'
      : 'stable'
  }
  locked.style.overflowX = 'hidden'
  locked.style.overflowY = 'hidden'
  return () => {
    html.style.scrollbarGutter = was.gutter
    locked.style.overflowX = was.overflowX
    locked.style.overflowY = was.overflowY
  }
}

const TABBABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]'
].join(',')

/**
 * The elements in `root` a Tab press reaches, in order (none inert, hidden or
 * tabindex -1), looking into open shadow roots, so a kit button's own
 * <button> counts where its host stands.
 */
export function tabbables(root: Element | ShadowRoot): HTMLElement[] {
  const found: HTMLElement[] = []
  for (const element of root.querySelectorAll<HTMLElement>('*')) {
    if (
      element.matches(TABBABLE) &&
      element.tabIndex >= 0 &&
      element.closest('[inert]') === null &&
      (typeof element.checkVisibility !== 'function' || element.checkVisibility())
    ) {
      found.push(element)
    }
    if (element.shadowRoot !== null) found.push(...tabbables(element.shadowRoot))
  }
  return found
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
