// <st-prose>: long-form text (a rules section, an article, a note) styled
// from the role tokens. It renders no shadow root: its content stays in the
// page, so a site's markdown output, term links and search highlighting work
// on it as they would anywhere. The element adopts @srdtown/ui/prose.css into
// its document (or shadow root) once; link that file too for server-rendered
// pages.
import sheetText from '../css/prose.css' with { type: 'text' }
import { define } from './internal/element'

let shared: CSSStyleSheet | undefined
const adopted = new WeakSet<Document | ShadowRoot>()

function sheet(): CSSStyleSheet {
  shared ??= new CSSStyleSheet()
  if (shared.cssRules.length === 0) shared.replaceSync(sheetText)
  return shared
}

/** The prose stylesheet's text, for a site that inlines it in a page's head. */
export const PROSE_CSS: string = sheetText

const Base: typeof HTMLElement =
  typeof HTMLElement === 'undefined' ? (class {} as unknown as typeof HTMLElement) : HTMLElement

export class StProse extends Base {
  connectedCallback(): void {
    // A document or a shadow root; checked by shape, which holds across realms.
    const root = this.getRootNode() as Document | ShadowRoot
    if (
      !('adoptedStyleSheets' in root) ||
      typeof CSSStyleSheet === 'undefined' ||
      adopted.has(root)
    )
      return
    adopted.add(root)
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet()]
  }
}

define('st-prose', StProse)
