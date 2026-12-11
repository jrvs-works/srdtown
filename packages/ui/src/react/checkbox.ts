// <Checkbox>: <st-checkbox> for React. Props are the element's properties; see ../checkbox.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../checkbox'

export interface CheckboxProps {
  readonly checked?: boolean
  readonly disabled?: boolean
  readonly name?: string
  readonly value?: string
  readonly required?: boolean
  readonly native?: boolean
  /** Its name when it has no words. */
  readonly 'aria-label'?: string
  readonly onInput?: (event: Event) => void
  readonly onChange?: (event: Event) => void
}

export const Checkbox: Wrapper<CheckboxProps> = wrap<CheckboxProps>('st-checkbox', {
  onInput: 'input',
  onChange: 'change'
})
