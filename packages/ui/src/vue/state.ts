// <State>: <st-state> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { StateKind } from '../state'
import '../state'

export type StateProps = {
  readonly kind?: StateKind
  readonly heading?: string
  readonly message?: string
  readonly compact?: boolean
}

export const State: VueWrapper<StateProps> = wrapVue<StateProps>('StState', 'st-state', [
  'kind',
  'heading',
  'message',
  'compact'
])
