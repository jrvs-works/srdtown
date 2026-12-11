// <Tab>: <st-tab> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../tab'

export type TabProps = {
  readonly selected?: boolean
}

export const Tab: VueWrapper<TabProps> = wrapVue<TabProps>('StTab', 'st-tab', ['selected'])
