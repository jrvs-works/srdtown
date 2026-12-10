// <TabPanel>: <st-tab-panel> for React. Props are the element's properties; see ../tab-panel.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../tab-panel'

export interface TabPanelProps {
  readonly label?: string
  readonly selected?: boolean
}

export const TabPanel: Wrapper<TabPanelProps> = wrap<TabPanelProps>('st-tab-panel')
