// <BackupTools>: <st-backup-tools> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { BackupImporter } from '../backup-tools'
import '../backup-tools'

export type BackupToolsProps = {
  readonly noun?: string
  readonly count?: number
  readonly large?: boolean
  readonly failed?: string
  readonly importer?: BackupImporter
}

export const BackupTools: VueWrapper<BackupToolsProps> = wrapVue<BackupToolsProps>(
  'StBackupTools',
  'st-backup-tools',
  ['noun', 'count', 'large', 'failed', 'importer']
)
