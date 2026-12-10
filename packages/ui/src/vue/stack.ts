// <Stack>: <st-stack> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { Space } from '../internal/element'
import '../stack'

export type StackProps = {
  readonly gap?: Space
  readonly align?: 'start' | 'center' | 'end'
}

export const Stack: VueWrapper<StackProps> = wrapVue<StackProps>('StStack', 'st-stack', [
  'gap',
  'align'
])
