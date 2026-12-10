// <Tooltip>: <st-tooltip> for React. Props are the element's properties; see ../tooltip.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../tooltip'

export interface TooltipProps {
  readonly text?: string
  readonly placement?: 'top' | 'bottom'
  readonly delay?: number
}

export const Tooltip: Wrapper<TooltipProps> = wrap<TooltipProps>('st-tooltip')
