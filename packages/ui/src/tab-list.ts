// <st-tab-list>: where the tab row of the <st-tabs> around it draws, when that
// is not above its panels (a page's header bar, beside other controls).
// `label` names the row; it falls back to the tabs'. Only the first list
// inside a tabs draws, once the tabs have found their panels.
import { css } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'
import { StTabs, row, tabRow } from './tabs'

export class StTabList extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    row,
    css`
      :host {
        display: block;
      }
      [role='tablist'] {
        margin-block-end: 0;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    label: { type: String }
  }

  /** The tab row's accessible name. */
  declare label: string | undefined

  get #tabs(): StTabs | null {
    if (typeof this.closest !== 'function') return null
    const tabs = this.closest('st-tabs')
    return tabs instanceof StTabs ? tabs : null
  }

  protected override render(): TemplateResult | string {
    const tabs = this.#tabs
    // Only the tabs' own list draws (the first inside it), and only once it has panels.
    if (tabs === null || tabs.list !== this || tabs.panels.length === 0) return ''
    return tabRow(tabs, this.label ?? tabs.label, this)
  }
}

define('st-tab-list', StTabList)
