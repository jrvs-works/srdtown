// <DataTable>: <st-data-table> for React. Props are the element's properties; see ../data-table.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../data-table'

export type DataTableProps = Record<never, never>

export const DataTable: Wrapper<DataTableProps> = wrap<DataTableProps>('st-data-table')
