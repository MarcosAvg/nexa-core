import { ExportButton } from '@/components/shared/export-button'

import { downloadDirectoryExport } from '../api/directory-api'
import type { DirectorySearch } from '../schemas'
import { DirectoryHeader } from './directory-header'

export function DirectoryPageHeader({
  query,
  canManage,
  canEmailAll,
  emailAllPending,
  onAdd,
  onEmailAll,
}: {
  query: DirectorySearch
  canManage: boolean
  canEmailAll: boolean
  emailAllPending: boolean
  onAdd: () => void
  onEmailAll: () => void
}) {
  return (
    <DirectoryHeader
      canManage={canManage}
      canEmailAll={canEmailAll}
      emailAllPending={emailAllPending}
      onAdd={onAdd}
      onEmailAll={onEmailAll}
      exportAction={
        <ExportButton
          filenamePrefix="Directorio_Contactos"
          loadFile={() => downloadDirectoryExport(query)}
        />
      }
    />
  )
}
