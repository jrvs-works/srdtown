// <Prose>: <st-prose> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../prose'

export type ProseProps = Record<never, never>

export const Prose: VueWrapper<ProseProps> = wrapVue<ProseProps>('StProse', 'st-prose', [])
