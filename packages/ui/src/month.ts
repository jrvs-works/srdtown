// <st-month>: one month as a calendar, a week to a row. Each day has a named
// slot, its date in ISO form, so the site puts what happens that day into it
// as ordinary children; a day with nothing in it shows just its number.
//
//   <st-month month="2026-12" today="2026-12-12">
//     <a slot="2026-12-18" href="/tables/hollow-crown/">The Hollow Crown</a>
//   </st-month>
//
// `week-start` is 1 (Monday, the default) or 0 (Sunday); `locale` names the
// language for the month and weekday names. The site draws its own previous
// and next links around it: the element shows the month it is given.
import { css, html, nothing } from 'lit'
import type { CSSResultGroup, PropertyDeclarations, TemplateResult } from 'lit'
import { StElement, define } from './internal/element'
import { tokens } from './internal/styles'

/** A day of the grid: its ISO date and day of month, or null for a blank. */
export type MonthCell = { readonly date: string; readonly day: number } | null

const pad = (n: number): string => String(n).padStart(2, '0')

/**
 * The weeks of `month` ("2026-12"), each seven cells, blanks before the first
 * and after the last day. Throws on a month it cannot read.
 */
export function monthWeeks(month: string, weekStart: 0 | 1 = 1): MonthCell[][] {
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  if (match === null) throw new RangeError(`st-month: "${month}" is not a YYYY-MM month`)
  const year = Number(match[1])
  const index = Number(match[2]) - 1
  if (index < 0 || index > 11) throw new RangeError(`st-month: "${month}" has no such month`)
  const days = new Date(Date.UTC(year, index + 1, 0)).getUTCDate()
  const first = new Date(Date.UTC(year, index, 1)).getUTCDay()
  const lead = (first - weekStart + 7) % 7
  const cells: MonthCell[] = Array.from({ length: lead }, () => null)
  for (let day = 1; day <= days; day++)
    cells.push({ date: `${year}-${pad(index + 1)}-${pad(day)}`, day })
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: MonthCell[][] = []
  for (let start = 0; start < cells.length; start += 7) weeks.push(cells.slice(start, start + 7))
  return weeks
}

export class StMonth extends StElement {
  static override styles: CSSResultGroup = [
    tokens,
    css`
      :host {
        display: block;
        color: var(--_ink);
        font: var(--_text-sm) / 1.4 var(--_font-body);
      }
      table {
        inline-size: 100%;
        table-layout: fixed;
        border-collapse: collapse;
      }
      caption {
        padding-block-end: var(--_space-2);
        text-align: start;
        font: 700 var(--_text-lg) / 1.25 var(--_font-display);
      }
      th {
        padding: var(--_space-1) var(--_space-2);
        color: var(--_ink-muted);
        font-weight: 600;
        text-align: start;
      }
      abbr {
        text-decoration: none;
      }
      td {
        block-size: var(--st-month-day-height, 6.5rem);
        padding: var(--_space-1) var(--_space-2) var(--_space-2);
        border: var(--_border) solid var(--_line);
        background: var(--_raised);
        vertical-align: top;
      }
      td.blank {
        background: var(--_sunken);
      }
      [part~='date'] {
        display: block;
        color: var(--_ink-muted);
        font-variant-numeric: tabular-nums;
      }
      td[aria-current='date'] [part~='date'] {
        color: var(--_brand);
        font-weight: 700;
      }
      .events {
        display: grid;
        gap: var(--_space-1);
        margin-block-start: var(--_space-1);
      }
      ::slotted(*) {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `
  ]

  static override properties: PropertyDeclarations = {
    month: { type: String },
    today: { type: String },
    weekStart: { type: Number, attribute: 'week-start' },
    locale: { type: String },
    heading: { type: String }
  }

  /** The month shown, "YYYY-MM". */
  declare month: string
  /** Today's date, "YYYY-MM-DD", marked when it falls in this month. */
  declare today: string | undefined
  /** 1 starts the week on Monday, 0 on Sunday. */
  declare weekStart: 0 | 1
  /** The language for month and weekday names, such as "en-GB". */
  declare locale: string | undefined
  /** The caption; defaults to the month's name and year. An empty one draws none. */
  declare heading: string | undefined

  constructor() {
    super()
    this.month = ''
    this.weekStart = 1
  }

  /** Weekday names in the week's order, long (for screen readers) and short. */
  #weekdays(weekStart: 0 | 1): { long: string; short: string }[] {
    const long = new Intl.DateTimeFormat(this.locale, { weekday: 'long', timeZone: 'UTC' })
    const short = new Intl.DateTimeFormat(this.locale, { weekday: 'short', timeZone: 'UTC' })
    // 2023-01-01 was a Sunday.
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(Date.UTC(2023, 0, 1 + ((i + weekStart) % 7)))
      return { long: long.format(day), short: short.format(day) }
    })
  }

  protected override render(): TemplateResult | typeof nothing {
    // Anything but a real YYYY-MM month (2026-13 included) renders nothing,
    // rather than throwing out of a render or a server-side page.
    const month = /^\d{4}-(\d{2})$/.exec(this.month)
    if (month === null || Number(month[1]) < 1 || Number(month[1]) > 12) return nothing
    const weekStart = this.weekStart === 0 ? 0 : 1
    const weeks = monthWeeks(this.month, weekStart)
    const caption =
      this.heading ??
      new Intl.DateTimeFormat(this.locale, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC'
      }).format(new Date(`${this.month}-01T00:00:00Z`))
    return html`<table part="month">
      ${caption === '' ? nothing : html`<caption part="caption">${caption}</caption>`}
      <thead><tr>${this.#weekdays(weekStart).map(
        day => html`<th scope="col" part="weekday"><abbr title=${day.long}>${day.short}</abbr></th>`
      )}</tr></thead>
      <tbody>${weeks.map(
        week =>
          html`<tr>${week.map(cell =>
            cell === null
              ? html`<td class="blank" part="blank"></td>`
              : html`<td part="day" data-date=${cell.date} aria-current=${cell.date === this.today ? 'date' : nothing}>
                <span part="date">${cell.day}</span>
                <div class="events"><slot name=${cell.date}></slot></div>
              </td>`
          )}</tr>`
      )}</tbody>
    </table>`
  }
}

define('st-month', StMonth)
