// <InboxItem>: <st-inbox-item> for React. Props are the element's properties; see ../inbox-item.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../inbox-item'

export interface InboxItemProps {
  readonly heading?: string
  readonly time?: string
  readonly datetime?: string
}

export const InboxItem: Wrapper<InboxItemProps> = wrap<InboxItemProps>('st-inbox-item')
