// <Month>: <st-month> for React. Props are the element's properties; see ../month.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../month'

export interface MonthProps {
  readonly month?: string
  readonly today?: string
  readonly weekStart?: 0 | 1
  readonly locale?: string
  readonly heading?: string
}

export const Month: Wrapper<MonthProps> = wrap<MonthProps>('st-month')
