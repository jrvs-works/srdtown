// <Switch>: <st-switch> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../switch'

export type SwitchProps = {
  readonly checked?: boolean
  readonly disabled?: boolean
  readonly name?: string
  readonly value?: string
}

export const Switch: VueWrapper<SwitchProps> = wrapVue<SwitchProps>('StSwitch', 'st-switch', [
  'checked',
  'disabled',
  'name',
  'value'
])
