// <Stack>: <st-stack> for React. Props are the element's properties; see ../stack.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { Space } from '../internal/element'
import '../stack'

export interface StackProps {
  readonly gap?: Space
  readonly align?: 'start' | 'center' | 'end'
}

export const Stack: Wrapper<StackProps> = wrap<StackProps>('st-stack')
