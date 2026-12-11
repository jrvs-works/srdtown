// <Field>: <st-field> for React. Props are the element's properties; see ../field.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { FieldType } from '../field'
import '../field'

export type { FieldType } from '../field'

export interface FieldProps {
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
  readonly onInput?: (event: Event) => void
  readonly onChange?: (event: Event) => void
}

export const Field: Wrapper<FieldProps> = wrap<FieldProps>('st-field', {
  onInput: 'input',
  onChange: 'change'
})
