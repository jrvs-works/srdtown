// <JrvsWorksStamp>: <st-jrvs-works-stamp> for React. Props are the element's properties; see ../jrvs-works-stamp.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { StampVariant } from '../jrvs-works-stamp'
import '../jrvs-works-stamp'

export type { StampVariant } from '../jrvs-works-stamp'

export interface JrvsWorksStampProps {
  readonly href?: string | undefined
  readonly target?: string | undefined
  readonly variant?: StampVariant | undefined
}

export const JrvsWorksStamp: Wrapper<JrvsWorksStampProps> =
  wrap<JrvsWorksStampProps>('st-jrvs-works-stamp')
