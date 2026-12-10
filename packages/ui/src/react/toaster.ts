// <Toaster>: <st-toaster> for React. Props are the element's properties; see ../toaster.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../toaster'

export interface ToasterProps {
  readonly closeLabel?: string
}

export const Toaster: Wrapper<ToasterProps> = wrap<ToasterProps>('st-toaster')
