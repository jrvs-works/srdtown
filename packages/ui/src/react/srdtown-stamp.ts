// <SrdTownStamp>: <st-srdtown-stamp> for React. Props are the element's properties; see ../srdtown-stamp.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../srdtown-stamp'

export interface SrdTownStampProps {
  readonly href?: string | undefined
  readonly target?: string | undefined
  readonly markOnly?: boolean | undefined
}

export const SrdTownStamp: Wrapper<SrdTownStampProps> = wrap<SrdTownStampProps>('st-srdtown-stamp')
