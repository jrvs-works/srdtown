// <Tab>: <st-tab> for React. Props are the element's properties; see ../tab.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../tab'

export interface TabProps {
  readonly selected?: boolean
}

export const Tab: Wrapper<TabProps> = wrap<TabProps>('st-tab')
