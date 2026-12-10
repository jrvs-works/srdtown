// <Tooltip>: <st-tooltip> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../tooltip'

export type TooltipProps = {
  readonly text?: string
  readonly placement?: 'top' | 'bottom'
  readonly delay?: number
}

export const Tooltip: VueWrapper<TooltipProps> = wrapVue<TooltipProps>('StTooltip', 'st-tooltip', [
  'text',
  'placement',
  'delay'
])
