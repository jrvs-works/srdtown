// <Month>: <st-month> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../month'

export type MonthProps = {
  readonly month?: string
  readonly today?: string
  readonly weekStart?: 0 | 1
  readonly locale?: string
  readonly heading?: string
}

export const Month: VueWrapper<MonthProps> = wrapVue<MonthProps>('StMonth', 'st-month', [
  'month',
  'today',
  'weekStart',
  'locale',
  'heading'
])
