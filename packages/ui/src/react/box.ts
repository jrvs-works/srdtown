// <Box>: <st-box> for React. Props are the element's properties; see ../box.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { Space } from '../internal/element'
import type { BoxTone } from '../box'
import '../box'

export type { BoxTone } from '../box'

export interface BoxProps {
  readonly label?: string
  readonly tone?: BoxTone
  readonly pad?: Space
  readonly flush?: boolean
}

export const Box: Wrapper<BoxProps> = wrap<BoxProps>('st-box')
