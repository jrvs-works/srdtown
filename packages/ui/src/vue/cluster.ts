// <Cluster>: <st-cluster> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { Space } from '../internal/element'
import '../cluster'

export type ClusterProps = {
  readonly gap?: Space
  readonly justify?: 'start' | 'center' | 'end' | 'between'
  readonly align?: 'center' | 'start' | 'baseline'
  readonly nowrap?: boolean
}

export const Cluster: VueWrapper<ClusterProps> = wrapVue<ClusterProps>('StCluster', 'st-cluster', [
  'gap',
  'justify',
  'align',
  'nowrap'
])
