// <Cluster>: <st-cluster> for React. Props are the element's properties; see ../cluster.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { Space } from '../internal/element'
import '../cluster'

export interface ClusterProps {
  readonly gap?: Space
  readonly justify?: 'start' | 'center' | 'end' | 'between'
  readonly align?: 'center' | 'start' | 'baseline'
  readonly nowrap?: boolean
}

export const Cluster: Wrapper<ClusterProps> = wrap<ClusterProps>('st-cluster')
