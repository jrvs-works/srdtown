// <Button>: <st-button> for React. Props are the element's properties; see ../button.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { ButtonVariant } from '../button'
import '../button'

export type { ButtonVariant } from '../button'

export interface ButtonProps {
  readonly variant?: ButtonVariant
  readonly size?: 'md' | 'sm'
  readonly type?: 'button' | 'submit' | 'reset'
  readonly href?: string
  readonly target?: string
  readonly disabled?: boolean
  readonly busy?: boolean
  readonly label?: string
  readonly onClick?: (event: MouseEvent) => void
}

export const Button: Wrapper<ButtonProps> = wrap<ButtonProps>('st-button', { onClick: 'click' })
