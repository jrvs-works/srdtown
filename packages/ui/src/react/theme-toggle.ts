// <ThemeToggle>: <st-theme-toggle> for React. Props are the element's properties; see ../theme-toggle.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { ThemeChoice, StThemeEvent } from '../theme-toggle'
import '../theme-toggle'

export type { ThemeChoice, StThemeEvent } from '../theme-toggle'

export interface ThemeToggleProps {
  readonly storageKey?: string
  readonly fallback?: ThemeChoice
  readonly lightColor?: string
  readonly darkColor?: string
  readonly onStTheme?: (event: StThemeEvent) => void
}

export const ThemeToggle: Wrapper<ThemeToggleProps> = wrap<ThemeToggleProps>('st-theme-toggle', {
  onStTheme: 'st-theme'
})
