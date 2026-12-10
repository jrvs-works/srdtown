// <Page>: <st-page> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { PageWidth } from '../page'
import '../page'

export type PageProps = {
  readonly width?: PageWidth
}

export const Page: VueWrapper<PageProps> = wrapVue<PageProps>('StPage', 'st-page', ['width'])
