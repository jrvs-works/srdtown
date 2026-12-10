// <JrvsWorksStamp>: <st-jrvs-works-stamp> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { StampVariant } from '../jrvs-works-stamp'
import '../jrvs-works-stamp'

export type JrvsWorksStampProps = {
  readonly href?: string
  readonly target?: string
  readonly variant?: StampVariant
}

export const JrvsWorksStamp: VueWrapper<JrvsWorksStampProps> = wrapVue<JrvsWorksStampProps>(
  'StJrvsWorksStamp',
  'st-jrvs-works-stamp',
  ['href', 'target', 'variant']
)
