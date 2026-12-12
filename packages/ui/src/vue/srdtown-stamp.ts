// <SrdTownStamp>: <st-srdtown-stamp> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../srdtown-stamp'

export type SrdTownStampProps = {
  readonly href?: string
  readonly target?: string
  readonly markOnly?: boolean
}

export const SrdTownStamp: VueWrapper<SrdTownStampProps> = wrapVue<SrdTownStampProps>(
  'StSrdTownStamp',
  'st-srdtown-stamp',
  ['href', 'target', 'markOnly']
)
