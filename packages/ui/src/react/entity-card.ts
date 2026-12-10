// <EntityCard>: <st-entity-card> for React. Props are the element's properties; see ../entity-card.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../entity-card'

export interface EntityCardProps {
  readonly name?: string
  readonly kicker?: string
  readonly href?: string
  readonly open?: boolean
  readonly linkLabel?: string
  readonly expandable?: boolean
  readonly onStToggle?: (event: CustomEvent<{ readonly open: boolean }>) => void
}

export const EntityCard: Wrapper<EntityCardProps> = wrap<EntityCardProps>('st-entity-card', {
  onStToggle: 'st-toggle'
})
