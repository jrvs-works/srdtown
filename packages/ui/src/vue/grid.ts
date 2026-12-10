// <Grid>: <st-grid> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { Space } from '../internal/element'
import '../grid'

export type GridProps = {
  readonly gap?: Space
  readonly min?: 'narrow' | 'wide'
}

export const Grid: VueWrapper<GridProps> = wrapVue<GridProps>('StGrid', 'st-grid', ['gap', 'min'])
