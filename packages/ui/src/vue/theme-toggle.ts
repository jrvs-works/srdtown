// <ThemeToggle>: <st-theme-toggle> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { ThemeChoice } from '../theme-toggle'
import '../theme-toggle'

export type ThemeToggleProps = {
  readonly storageKey?: string
  readonly fallback?: ThemeChoice
  readonly lightColor?: string
  readonly darkColor?: string
}

export const ThemeToggle: VueWrapper<ThemeToggleProps> = wrapVue<ThemeToggleProps>(
  'StThemeToggle',
  'st-theme-toggle',
  ['storageKey', 'fallback', 'lightColor', 'darkColor']
)
