// <AccountMenu>: <st-account-menu> for React. Props are the element's properties; see ../account-menu.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../account-menu'

export interface AccountMenuProps {
  readonly name?: string
  readonly avatar?: string
  readonly signInHref?: string
  readonly signInLabel?: string
  readonly signOutHref?: string
  readonly signOutLabel?: string
  readonly unavailable?: boolean
  readonly unavailableLabel?: string
  readonly open?: boolean
  /** A menu of the site's own trigger (slot `trigger`) and `role="menuitem"` rows. */
  readonly native?: boolean
  /** The menu's name, in `native`. */
  readonly label?: string
  /** The menu opened or closed (`native`). */
  readonly onStToggle?: (event: CustomEvent<{ readonly open: boolean }>) => void
  /** Before sign-out POSTs; cancel it to sign out yourself and stay on the page. */
  readonly onStSignOut?: (event: CustomEvent<Record<string, never>>) => void
}

export const AccountMenu: Wrapper<AccountMenuProps> = wrap<AccountMenuProps>('st-account-menu', {
  onStSignOut: 'st-sign-out',
  onStToggle: 'st-toggle'
})
