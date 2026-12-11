// <RadioGroup>: <st-radio-group> for React. Props are the element's properties; see ../radio-group.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../radio-group'

export interface RadioGroupProps {
  readonly name?: string
  readonly value?: string
  readonly label?: string
  readonly required?: boolean
  readonly disabled?: boolean
  readonly inline?: boolean
  readonly 'aria-label'?: string
  readonly onInput?: (event: Event) => void
  readonly onChange?: (event: Event) => void
}

export const RadioGroup: Wrapper<RadioGroupProps> = wrap<RadioGroupProps>('st-radio-group', {
  onInput: 'input',
  onChange: 'change'
})
