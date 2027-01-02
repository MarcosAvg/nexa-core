import { BarChart3 } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'

import { ExportButton } from '@/components/shared/export-button'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { downloadMediaExport } from '../api/media-api'
import type { MediaSearch } from '../schemas'
import { MediaImportModal } from './media-import-modal'
import {
  InventoryMediaView,
  MediaHeader,
  useMediaPageActions,
} from './media-inventory-view'

const MediaUsageModal = lazy(() =>
  import('@/features/media-usage').then((module) => ({
    default: module.MediaUsageModal,
  })),
)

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
      {usageOpen ? (
        <Suspense fallback={null}>
          <MediaUsageModal open onClose={() => setUsageOpen(false)} />
        </Suspense>
      ) : null}
    </>
  )
}
