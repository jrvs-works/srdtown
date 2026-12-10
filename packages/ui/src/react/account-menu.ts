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
}

export const AccountMenu: Wrapper<AccountMenuProps> = wrap<AccountMenuProps>('st-account-menu')
