// <InstallPrompt>: <st-install-prompt> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../install-prompt'

export type InstallPromptProps = Record<never, never>

export const InstallPrompt: VueWrapper<InstallPromptProps> = wrapVue<InstallPromptProps>(
  'StInstallPrompt',
  'st-install-prompt',
  []
)
