import { useAuth } from '@/features/auth'
import type { MediaSearch } from '../schemas'
import {
  InventoryMediaView,
  MediaHeader,
  useMediaPageActions,
} from './media-inventory-view'
import { MediaViewTabs } from './media-view-tabs'
import { PendingDeliveriesView } from './pending-deliveries-view'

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
  const changeView = (view: 'inventory' | 'pending') => {
    if (view === query.view) return
    onUpdate({
      view,
      page: 1,
      status: '',
      origin: '',
      buildingId: '',
      organizationalUnitId: '',
      search: '',
      mediaTypeId: '',
    })
  }
  return (
    <>
      <MediaHeader
        canManage={canManage && query.view === 'inventory'}
        onNew={() => actions.setForm({ item: null })}
      />
      <MediaViewTabs view={query.view} onChange={changeView} />
      {query.view === 'pending' ? (
        <PendingDeliveriesView
          query={query}
          onUpdate={onUpdate}
          onOpen={onOpen}
        />
      ) : (
        <InventoryMediaView
          query={query}
          onUpdate={onUpdate}
          onOpen={onOpen}
          canManage={canManage}
          actions={actions}
        />
      )}
    </>
  )
}
