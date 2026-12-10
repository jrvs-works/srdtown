// <Tabs>: <st-tabs> for React. Props are the element's properties; see ../tabs.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { StTabsChangeEvent } from '../tabs'
import '../tabs'

export type { StTabsChangeEvent } from '../tabs'

export interface TabsProps {
  readonly selected?: number
  readonly label?: string
  readonly onStChange?: (event: StTabsChangeEvent) => void
}

export const Tabs: Wrapper<TabsProps> = wrap<TabsProps>('st-tabs', { onStChange: 'st-change' })
