// <TabList>: <st-tab-list> for Vue. Props are the element's properties.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../tab-list'

export type TabListProps = {
  readonly label?: string
}

export const TabList: VueWrapper<TabListProps> = wrapVue<TabListProps>('StTabList', 'st-tab-list', [
  'label'
])
