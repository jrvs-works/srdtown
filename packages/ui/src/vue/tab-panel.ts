// <TabPanel>: <st-tab-panel> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../tab-panel'

export type TabPanelProps = {
  readonly label?: string
  readonly selected?: boolean
}

export const TabPanel: VueWrapper<TabPanelProps> = wrapVue<TabPanelProps>(
  'StTabPanel',
  'st-tab-panel',
  ['label', 'selected']
)
