// <Grid>: <st-grid> for React. Props are the element's properties; see ../grid.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { Space } from '../internal/element'
import '../grid'

export interface GridProps {
  readonly gap?: Space
  readonly min?: 'narrow' | 'wide'
}

export const Grid: Wrapper<GridProps> = wrap<GridProps>('st-grid')
