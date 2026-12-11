// <Toaster>: <st-toaster> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { ToasterIcons, ToasterPosition } from '../toaster'
import '../toaster'

export type ToasterProps = {
  readonly closeLabel?: string
  readonly position?: ToasterPosition
  readonly icons?: ToasterIcons
  readonly label?: string
}

export const Toaster: VueWrapper<ToasterProps> = wrapVue<ToasterProps>('StToaster', 'st-toaster', [
  'closeLabel',
  'position',
  'icons',
  'label'
])
