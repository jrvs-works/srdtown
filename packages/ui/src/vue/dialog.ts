// <Dialog>: <st-dialog> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../dialog'

export type DialogProps = {
  readonly open?: boolean
  readonly heading?: string
  readonly size?: 'default' | 'wide'
  readonly closeLabel?: string
}

export const Dialog: VueWrapper<DialogProps> = wrapVue<DialogProps>('StDialog', 'st-dialog', [
  'open',
  'heading',
  'size',
  'closeLabel'
])
