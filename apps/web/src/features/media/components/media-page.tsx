import { ExportButton } from '@/components/shared/export-button'
import { useAuth } from '@/features/auth'
import { downloadMediaExport } from '../api/media-api'
import type { MediaSearch } from '../schemas'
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
  const canManage = useAuth().can('media.manage')
  const actions = useMediaPageActions(canManage)
  return (
    <>
      <MediaHeader
        canManage={canManage}
        onNew={() => actions.setForm({ item: null })}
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
    </>
  )
}
