import { ExportMenu } from '@/components/shared/export-menu'

import { downloadDirectoryExport } from '../api/directory-api'
import type { DirectorySearch } from '../schemas'
import { DirectoryHeader } from './directory-header'

function DirectoryExportMenu({ query }: { query: DirectorySearch }) {
  return (
    <ExportMenu
      filenamePrefix="Directorio_Contactos"
      options={[
        {
          label: 'Hoja única',
          loadFile: () => downloadDirectoryExport(query),
        },
        {
          label: 'Separado por unidad',
          loadFile: () => downloadDirectoryExport(query, { group: 'unit' }),
        },
        {
          label: 'Todas las unidades (ZIP)',
          loadFile: () =>
            downloadDirectoryExport(query, {
              group: 'unit',
              format: 'zip',
            }),
          extension: 'zip',
        },
      ]}
    />
  )
}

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
      exportAction={<DirectoryExportMenu query={query} />}
    />
  )
}
