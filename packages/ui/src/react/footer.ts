// <Footer>: <st-footer> for React. Props are the element's properties; see ../footer.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { StampVariant } from '../jrvs-works-stamp'
import '../footer'

export type { StampVariant } from '../jrvs-works-stamp'

export interface FooterProps {
  readonly label?: string | undefined
  readonly stamp?: StampVariant | undefined
  readonly stampTarget?: string | undefined
}

export const Footer: Wrapper<FooterProps> = wrap<FooterProps>('st-footer')
