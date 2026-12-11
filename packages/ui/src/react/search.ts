// <Search>: <st-search> for React. Props are the element's properties; see ../search.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type {
  SearchResult,
  StOptionEvent,
  StSearchEvent,
  StSelectEvent,
  StSubmitEvent
} from '../search'
import '../search'

export type {
  SearchResult,
  StOptionEvent,
  StSearchEvent,
  StSelectEvent,
  StSubmitEvent
} from '../search'

export interface SearchProps {
  readonly label?: string
  readonly placeholder?: string
  readonly query?: string
  readonly results?: readonly SearchResult[]
  readonly filter?: boolean
  readonly autoactive?: boolean
  /** The children are the field and the list; the element drives them. */
  readonly own?: boolean
  readonly variant?: 'inline' | 'hero'
  readonly emptyLabel?: string
  readonly onStSearch?: (event: StSearchEvent) => void
  readonly onStSelect?: (event: StSelectEvent) => void
  readonly onStSubmit?: (event: StSubmitEvent) => void
  readonly onStOption?: (event: StOptionEvent) => void
}

export const Search: Wrapper<SearchProps> = wrap<SearchProps>('st-search', {
  onStSearch: 'st-search',
  onStSelect: 'st-select',
  onStSubmit: 'st-submit',
  onStOption: 'st-option'
})
