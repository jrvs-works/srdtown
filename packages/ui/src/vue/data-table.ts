// <DataTable>: <st-data-table> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../data-table'

export type DataTableProps = Record<never, never>

export const DataTable: VueWrapper<DataTableProps> = wrapVue<DataTableProps>(
  'StDataTable',
  'st-data-table',
  []
)
