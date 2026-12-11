// <BackupTools>: <st-backup-tools> for React. Props are the element's properties; see ../backup-tools.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { BackupImporter, StImportErrorEvent } from '../backup-tools'
import '../backup-tools'

export type { BackupImporter, StImportErrorEvent } from '../backup-tools'

export interface BackupToolsProps {
  readonly noun?: string
  readonly count?: number
  readonly large?: boolean
  readonly failed?: string
  readonly importer?: BackupImporter
  readonly onStExport?: (event: CustomEvent<null>) => void
  readonly onStImportError?: (event: StImportErrorEvent) => void
}

export const BackupTools: Wrapper<BackupToolsProps> = wrap<BackupToolsProps>('st-backup-tools', {
  onStExport: 'st-export',
  onStImportError: 'st-import-error'
})
