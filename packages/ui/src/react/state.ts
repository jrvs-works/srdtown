// <State>: <st-state> for React. Props are the element's properties; see ../state.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { StateKind } from '../state'
import '../state'

export type { StateKind } from '../state'

export interface StateProps {
  readonly kind?: StateKind
  readonly heading?: string
  readonly message?: string
  readonly compact?: boolean
}

export const State: Wrapper<StateProps> = wrap<StateProps>('st-state')
