// <Checkbox>: <st-checkbox> for Vue. Props are the element's properties; listen with `@change`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../checkbox'

export type CheckboxProps = {
  readonly checked?: boolean
  readonly disabled?: boolean
  readonly name?: string
  readonly value?: string
  readonly required?: boolean
  readonly native?: boolean
}

export const Checkbox: VueWrapper<CheckboxProps> = wrapVue<CheckboxProps>(
  'StCheckbox',
  'st-checkbox',
  ['checked', 'disabled', 'name', 'value', 'required', 'native']
)
