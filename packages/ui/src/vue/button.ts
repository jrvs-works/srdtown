// <Button>: <st-button> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { ButtonVariant } from '../button'
import '../button'

export type ButtonProps = {
  readonly variant?: ButtonVariant
  readonly size?: 'md' | 'sm'
  readonly type?: 'button' | 'submit' | 'reset'
  readonly href?: string
  readonly target?: string
  readonly disabled?: boolean
  readonly busy?: boolean
  readonly label?: string
}

export const Button: VueWrapper<ButtonProps> = wrapVue<ButtonProps>('StButton', 'st-button', [
  'variant',
  'size',
  'type',
  'href',
  'target',
  'disabled',
  'busy',
  'label'
])
