// <Confirm>: <st-confirm> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../confirm'

export type ConfirmProps = {
  readonly open?: boolean
  readonly heading?: string
  readonly message?: string
  readonly confirmLabel?: string
  readonly cancelLabel?: string
  readonly danger?: boolean
}

export const Confirm: VueWrapper<ConfirmProps> = wrapVue<ConfirmProps>('StConfirm', 'st-confirm', [
  'open',
  'heading',
  'message',
  'confirmLabel',
  'cancelLabel',
  'danger'
])
