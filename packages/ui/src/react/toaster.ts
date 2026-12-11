// <Toaster>: <st-toaster> for React. Props are the element's properties; see ../toaster.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { ToasterIcons, ToasterPosition } from '../toaster'
import '../toaster'

export type {
  ToastAction,
  ToastOptions,
  ToastRecord,
  ToasterIcons,
  ToasterPosition
} from '../toaster'

export interface ToasterProps {
  readonly closeLabel?: string
  readonly position?: ToasterPosition
  readonly icons?: ToasterIcons
  readonly label?: string
}

export const Toaster: Wrapper<ToasterProps> = wrap<ToasterProps>('st-toaster')
