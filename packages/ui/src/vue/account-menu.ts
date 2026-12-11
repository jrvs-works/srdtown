// <AccountMenu>: <st-account-menu> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../account-menu'

export type AccountMenuProps = {
  readonly name?: string
  readonly avatar?: string
  readonly signInHref?: string
  readonly signInLabel?: string
  readonly signOutHref?: string
  readonly signOutLabel?: string
  readonly unavailable?: boolean
  readonly unavailableLabel?: string
  readonly open?: boolean
  readonly native?: boolean
  readonly label?: string
}

export const AccountMenu: VueWrapper<AccountMenuProps> = wrapVue<AccountMenuProps>(
  'StAccountMenu',
  'st-account-menu',
  [
    'name',
    'avatar',
    'signInHref',
    'signInLabel',
    'signOutHref',
    'signOutLabel',
    'unavailable',
    'unavailableLabel',
    'open',
    'native',
    'label'
  ]
)
