// <Page>: <st-page> for React. Props are the element's properties; see ../page.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { PageWidth } from '../page'
import '../page'

export type { PageWidth } from '../page'

export interface PageProps {
  readonly width?: PageWidth
}

export const Page: Wrapper<PageProps> = wrap<PageProps>('st-page')
