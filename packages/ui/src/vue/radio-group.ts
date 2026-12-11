// <RadioGroup>: <st-radio-group> for Vue. Props are the element's properties; listen with `@change`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../radio-group'

export type RadioGroupProps = {
  readonly name?: string
  readonly value?: string
  readonly label?: string
  readonly required?: boolean
  readonly disabled?: boolean
  readonly inline?: boolean
}

export const RadioGroup: VueWrapper<RadioGroupProps> = wrapVue<RadioGroupProps>(
  'StRadioGroup',
  'st-radio-group',
  ['name', 'value', 'label', 'required', 'disabled', 'inline']
)
