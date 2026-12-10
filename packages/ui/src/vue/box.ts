// <Box>: <st-box> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { Space } from '../internal/element'
import type { BoxTone } from '../box'
import '../box'

export type BoxProps = {
  readonly label?: string
  readonly tone?: BoxTone
  readonly pad?: Space
  readonly flush?: boolean
}

export const Box: VueWrapper<BoxProps> = wrapVue<BoxProps>('StBox', 'st-box', [
  'label',
  'tone',
  'pad',
  'flush'
])
