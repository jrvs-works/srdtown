// <Segmented>: <st-segmented> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { SegmentedOption } from '../segmented'
import '../segmented'

export type SegmentedProps = {
  readonly options?: readonly SegmentedOption[]
  readonly value?: string
  readonly multiple?: boolean
  readonly values?: readonly string[]
  readonly fill?: boolean
  readonly wrap?: boolean
  readonly label?: string
  readonly name?: string
  readonly disabled?: boolean
}

export const Segmented: VueWrapper<SegmentedProps> = wrapVue<SegmentedProps>(
  'StSegmented',
  'st-segmented',
  ['options', 'value', 'multiple', 'values', 'fill', 'wrap', 'label', 'name', 'disabled']
)
