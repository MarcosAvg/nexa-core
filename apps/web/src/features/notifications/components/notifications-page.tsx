import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { notificationsKeys } from '@/lib/query-keys'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications-api'
import type { NotificationPage, NotificationSearch } from '../schemas'
import { NotificationsList } from './notifications-list'

function useNotificationActions() {
  const queryClient = useQueryClient()
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: notificationsKeys.root })
  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      await invalidate()
    },
  })
  const readAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: async (updated) => {
      await invalidate()
      toast.success(`Se marcaron ${updated} notificaciones como leídas`)
    },
  })
  return { readMutation, readAllMutation }
}

function NotificationsHeader({
  unreadCount,
  pending,
  onReadAll,
}: {
  unreadCount: number
  pending: boolean
  onReadAll: () => void
}) {
  return (
    <PageHeader
      title="Notificaciones"
      description="Avisos internos de tiquetes, inventario y cambios de cuenta."
      actions={
        <Button
          type="button"
          variant="outline"
          disabled={unreadCount === 0 || pending}
          onClick={onReadAll}
        >
          {pending ? 'Marcando…' : 'Marcar todas como leídas'}
        </Button>
      }
    />
  )
}

function NotificationFilter({
  query,
  onUpdate,
}: {
  query: NotificationSearch
  onUpdate: (patch: Partial<NotificationSearch>) => void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Select
        aria-label="Filtro de notificaciones"
        value={query.unread}
        onChange={(event) => {
          const value = event.target.value
          if (value === '' || value === 'true' || value === 'false') {
            onUpdate({ unread: value, page: 1 })
          }
        }}
      >
        <option value="">Todas las notificaciones</option>
        <option value="true">Solo no leídas</option>
      </Select>
    </div>
  )
}

function NotificationsResults({
  data,
  query,
  pending,
  onMarkRead,
  onUpdate,
}: {
  data: NotificationPage
  query: NotificationSearch
  pending: boolean
  onMarkRead: (id: string) => void
  onUpdate: (patch: Partial<NotificationSearch>) => void
}) {
  return (
    <>
      {data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay notificaciones que coincidan con el filtro.
        </p>
      ) : (
        <NotificationsList
          items={data.items}
          pending={pending}
          onMarkRead={onMarkRead}
        />
      )}
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
  )
}

export function NotificationsPage({
  query,
  onUpdate,
}: {
  query: NotificationSearch
  onUpdate: (patch: Partial<NotificationSearch>) => void
}) {
  const listQuery = useQuery({
    queryKey: notificationsKeys.list(JSON.stringify(query)),
    queryFn: () => fetchNotifications(query),
    placeholderData: keepPreviousData,
  })
  const { readMutation, readAllMutation } = useNotificationActions()
  const data = listQuery.data
  return (
    <>
      <NotificationsHeader
        unreadCount={data?.unreadCount ?? 0}
        pending={readAllMutation.isPending}
        onReadAll={() => readAllMutation.mutate()}
      />
      <NotificationFilter query={query} onUpdate={onUpdate} />
      {listQuery.error ? <ErrorAlert error={listQuery.error} /> : null}
      {readMutation.error ? <ErrorAlert error={readMutation.error} /> : null}
      {readAllMutation.error ? (
        <ErrorAlert error={readAllMutation.error} />
      ) : null}
      {listQuery.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Cargando notificaciones…
        </p>
      ) : null}
      {data ? (
        <NotificationsResults
          data={data}
          query={query}
          pending={readMutation.isPending}
          onMarkRead={(id) => readMutation.mutate(id)}
          onUpdate={onUpdate}
        />
      ) : null}
    </>
  )
}
