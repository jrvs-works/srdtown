// <Switch>: <st-switch> for React. Props are the element's properties; see ../switch.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../switch'

export interface SwitchProps {
  readonly checked?: boolean
  readonly disabled?: boolean
  readonly name?: string
  readonly value?: string
  readonly onChange?: (event: Event) => void
}

export const Switch: Wrapper<SwitchProps> = wrap<SwitchProps>('st-switch', { onChange: 'change' })
