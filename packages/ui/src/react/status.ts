// <Status>: <st-status> for React. Props are the element's properties; see ../status.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { StatusTone } from '../status'
import '../status'

export type { StatusTone } from '../status'

export interface StatusProps {
  readonly tone?: StatusTone
}

export const Status: Wrapper<StatusProps> = wrap<StatusProps>('st-status')
