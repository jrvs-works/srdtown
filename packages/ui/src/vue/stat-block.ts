// <StatBlock>: <st-stat-block> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { Stat } from '../stat-block'
import '../stat-block'

export type StatBlockProps = {
  readonly stats?: readonly Stat[]
  readonly label?: string
  readonly inline?: boolean
}

export const StatBlock: VueWrapper<StatBlockProps> = wrapVue<StatBlockProps>(
  'StStatBlock',
  'st-stat-block',
  ['stats', 'label', 'inline']
)
