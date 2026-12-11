// <Search>: <st-search> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { SearchResult } from '../search'
import '../search'

export type SearchProps = {
  readonly label?: string
  readonly placeholder?: string
  readonly query?: string
  readonly results?: readonly SearchResult[]
  readonly filter?: boolean
  readonly autoactive?: boolean
  readonly own?: boolean
  readonly variant?: 'inline' | 'hero'
  readonly emptyLabel?: string
}

export const Search: VueWrapper<SearchProps> = wrapVue<SearchProps>('StSearch', 'st-search', [
  'label',
  'placeholder',
  'query',
  'results',
  'filter',
  'autoactive',
  'own',
  'variant',
  'emptyLabel'
])
