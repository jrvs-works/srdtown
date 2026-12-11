// <Citation>: <st-citation> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../citation'

export type CitationProps = {
  readonly book?: string
  readonly page?: number
  readonly href?: string
  readonly printings?: number
  readonly separator?: string
}

export const Citation: VueWrapper<CitationProps> = wrapVue<CitationProps>(
  'StCitation',
  'st-citation',
  ['book', 'page', 'href', 'printings', 'separator']
)
