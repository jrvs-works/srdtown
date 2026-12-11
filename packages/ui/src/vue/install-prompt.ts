// <InstallPrompt>: <st-install-prompt> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../install-prompt'

export type InstallPromptProps = {
  /** The site's own button, the element's child, is the control. */
  readonly native?: boolean
}

export const InstallPrompt: VueWrapper<InstallPromptProps> = wrapVue<InstallPromptProps>(
  'StInstallPrompt',
  'st-install-prompt',
  ['native']
)
