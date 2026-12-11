// <Radio>: <st-radio> for Vue. Props are the element's properties.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../radio'

export type RadioProps = {
  readonly value?: string
  readonly checked?: boolean
  readonly disabled?: boolean
  readonly native?: boolean
}

export const Radio: VueWrapper<RadioProps> = wrapVue<RadioProps>('StRadio', 'st-radio', [
  'value',
  'checked',
  'disabled',
  'native'
])
