// <Citation>: <st-citation> for React. Props are the element's properties; see ../citation.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../citation'

export interface CitationProps {
  readonly book?: string
  readonly page?: number
  readonly href?: string
  readonly printings?: number
  readonly separator?: string
}

export const Citation: Wrapper<CitationProps> = wrap<CitationProps>('st-citation')
