// <EntityCard>: <st-entity-card> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../entity-card'

export type EntityCardProps = {
  readonly name?: string
  readonly kicker?: string
  readonly href?: string
  readonly open?: boolean
  readonly linkLabel?: string
  readonly expandable?: boolean
}

export const EntityCard: VueWrapper<EntityCardProps> = wrapVue<EntityCardProps>(
  'StEntityCard',
  'st-entity-card',
  ['name', 'kicker', 'href', 'open', 'linkLabel', 'expandable']
)
