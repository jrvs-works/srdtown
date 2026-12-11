// <Radio>: <st-radio> for React. Props are the element's properties; see ../radio.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../radio'

export interface RadioProps {
  readonly value?: string
  readonly checked?: boolean
  readonly disabled?: boolean
  readonly native?: boolean
  /** Its name when it has no words. */
  readonly 'aria-label'?: string
  /** A radio outside a group: it checked itself. */
  readonly onInput?: (event: Event) => void
  readonly onChange?: (event: Event) => void
}

export const Radio: Wrapper<RadioProps> = wrap<RadioProps>('st-radio', {
  onInput: 'input',
  onChange: 'change'
})
