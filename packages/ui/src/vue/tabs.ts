// <Tabs>: <st-tabs> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../tabs'

export type TabsProps = {
  readonly selected?: number
  readonly label?: string
}

export const Tabs: VueWrapper<TabsProps> = wrapVue<TabsProps>('StTabs', 'st-tabs', [
  'selected',
  'label'
])
