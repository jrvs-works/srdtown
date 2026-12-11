// <Segmented>: <st-segmented> for React. Props are the element's properties; see ../segmented.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { SegmentedOption } from '../segmented'
import '../segmented'

export type { SegmentedOption } from '../segmented'

export interface SegmentedProps {
  readonly options?: readonly SegmentedOption[]
  readonly value?: string
  readonly multiple?: boolean
  readonly values?: readonly string[]
  readonly fill?: boolean
  readonly wrap?: boolean
  readonly label?: string
  readonly name?: string
  readonly disabled?: boolean
  readonly onChange?: (event: Event) => void
}

export const Segmented: Wrapper<SegmentedProps> = wrap<SegmentedProps>('st-segmented', {
  onChange: 'change'
})
