import { useAuth } from '@/features/auth'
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
