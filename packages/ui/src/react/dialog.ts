// <Dialog>: <st-dialog> for React. Props are the element's properties; see ../dialog.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { StCloseEvent } from '../dialog'
import '../dialog'

export type { StCloseEvent } from '../dialog'

export interface DialogProps {
  readonly open?: boolean
  readonly heading?: string
  readonly size?: 'default' | 'wide'
  readonly closeLabel?: string
  readonly native?: boolean
  readonly alert?: boolean
  readonly contained?: boolean
  readonly initialFocus?: HTMLElement | null | undefined
  readonly returnFocus?: HTMLElement | null | undefined
  readonly onStClose?: (event: StCloseEvent) => void
}

export const Dialog: Wrapper<DialogProps> = wrap<DialogProps>('st-dialog', {
  onStClose: 'st-close'
})
