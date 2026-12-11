// <Field>: <st-field> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { FieldType } from '../field'
import '../field'

export type FieldProps = {
  readonly label?: string
  readonly name?: string
  readonly value?: string
  readonly type?: FieldType
  readonly placeholder?: string
  readonly hint?: string
  readonly error?: string
  readonly required?: boolean
  readonly disabled?: boolean
  readonly multiline?: boolean
  readonly autocomplete?: string
  readonly native?: boolean
}

export const Field: VueWrapper<FieldProps> = wrapVue<FieldProps>('StField', 'st-field', [
  'label',
  'name',
  'value',
  'type',
  'placeholder',
  'hint',
  'error',
  'required',
  'disabled',
  'multiline',
  'autocomplete',
  'native'
])
