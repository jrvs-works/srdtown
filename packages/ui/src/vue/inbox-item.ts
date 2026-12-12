// <InboxItem>: <st-inbox-item> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../inbox-item'

export type InboxItemProps = {
  readonly heading?: string
  readonly time?: string
  readonly datetime?: string
}

export const InboxItem: VueWrapper<InboxItemProps> = wrapVue<InboxItemProps>(
  'StInboxItem',
  'st-inbox-item',
  ['heading', 'time', 'datetime']
)
