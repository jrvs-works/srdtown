// <Popover>: <st-popover> for React. Props are the element's properties; see ../popover.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { StToggleEvent } from '../popover'
import '../popover'

export type { StToggleEvent } from '../popover'

export interface PopoverProps {
  readonly open?: boolean
  readonly side?: 'bottom' | 'top'
  readonly align?: 'start' | 'center' | 'end'
  readonly offset?: number
  readonly hover?: boolean
  readonly arrow?: boolean
  readonly label?: string
  readonly onStToggle?: (event: StToggleEvent) => void
}

export const Popover: Wrapper<PopoverProps> = wrap<PopoverProps>('st-popover', {
  onStToggle: 'st-toggle'
})
