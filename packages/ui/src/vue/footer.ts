// <Footer>: <st-footer> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { StampVariant } from '../jrvs-works-stamp'
import '../footer'

export type FooterProps = {
  readonly label?: string
  readonly stamp?: StampVariant
  readonly stampTarget?: string
}

export const Footer: VueWrapper<FooterProps> = wrapVue<FooterProps>('StFooter', 'st-footer', [
  'label',
  'stamp',
  'stampTarget'
])
