import { BarChart3 } from 'lucide-react'
import { useState } from 'react'

import { ExportButton } from '@/components/shared/export-button'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { MediaUsageModal } from '@/features/media-usage'
import { downloadMediaExport } from '../api/media-api'
import type { MediaSearch } from '../schemas'
import { MediaImportModal } from './media-import-modal'
import {
  InventoryMediaView,
  MediaHeader,
  useMediaPageActions,
} from './media-inventory-view'

export function MediaPage({
  query,
  onUpdate,
  onOpen,
}: {
  query: MediaSearch
  onUpdate: (patch: Partial<MediaSearch>) => void
  onOpen: (id: string) => void
}) {
  const auth = useAuth()
  const canManage = auth.can('media.manage')
  const canUsage = auth.can('media.view') && auth.can('personnel.view')
  const [importOpen, setImportOpen] = useState(false)
  const [usageOpen, setUsageOpen] = useState(false)
  const actions = useMediaPageActions(canManage)
  return (
    <>
      <MediaHeader
        canManage={canManage}
        onNew={() => actions.setForm({ item: null })}
        onImport={() => setImportOpen(true)}
        usageAction={
          canUsage ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setUsageOpen(true)}
            >
              <BarChart3 aria-hidden="true" />
              Conteo de uso
            </Button>
          ) : null
        }
        exportAction={
          <ExportButton
            filenamePrefix="Medios_Nexa"
            loadFile={() => downloadMediaExport(query)}
          />
        }
      />
      <InventoryMediaView
        query={query}
        onUpdate={onUpdate}
        onOpen={onOpen}
        canManage={canManage}
        actions={actions}
      />
      {importOpen ? (
        <MediaImportModal open onClose={() => setImportOpen(false)} />
      ) : null}
      <MediaUsageModal open={usageOpen} onClose={() => setUsageOpen(false)} />
    </>
  )
}
