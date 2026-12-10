// <Popover>: <st-popover> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../popover'

export type PopoverProps = {
  readonly open?: boolean
  readonly align?: 'start' | 'end'
  readonly label?: string
}

export const Popover: VueWrapper<PopoverProps> = wrapVue<PopoverProps>('StPopover', 'st-popover', [
  'open',
  'align',
  'label'
])
