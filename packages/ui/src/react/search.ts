// <Search>: <st-search> for React. Props are the element's properties; see ../search.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { SearchResult, StSearchEvent, StSelectEvent } from '../search'
import '../search'

export type { SearchResult, StSearchEvent, StSelectEvent } from '../search'

export interface SearchProps {
  readonly label?: string
  readonly placeholder?: string
  readonly query?: string
  readonly results?: readonly SearchResult[]
  readonly filter?: boolean
  readonly autoactive?: boolean
  readonly variant?: 'inline' | 'hero'
  readonly emptyLabel?: string
  readonly onStSearch?: (event: StSearchEvent) => void
  readonly onStSelect?: (event: StSelectEvent) => void
}

export const Search: Wrapper<SearchProps> = wrap<SearchProps>('st-search', {
  onStSearch: 'st-search',
  onStSelect: 'st-select'
})
