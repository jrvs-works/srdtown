// <Confirm>: <st-confirm> for React. Props are the element's properties; see ../confirm.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../confirm'

export interface ConfirmProps {
  readonly open?: boolean
  readonly heading?: string
  readonly message?: string
  readonly confirmLabel?: string
  readonly cancelLabel?: string
  readonly danger?: boolean
  readonly onStConfirm?: (event: CustomEvent<null>) => void
  readonly onStCancel?: (event: CustomEvent<null>) => void
}

export const Confirm: Wrapper<ConfirmProps> = wrap<ConfirmProps>('st-confirm', {
  onStConfirm: 'st-confirm',
  onStCancel: 'st-cancel'
})
