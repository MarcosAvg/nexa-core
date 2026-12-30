import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorAlert } from '@/components/shared/error-alert'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { notificationsKeys } from '@/lib/query-keys'
import {
  deleteAllNotifications,
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications-api'
import type { NotificationPage, NotificationSearch } from '../schemas'
import { NotificationsList } from './notifications-list'

type DeleteTarget = { kind: 'one'; id: string } | { kind: 'all' }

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
  return { readMutation, readAllMutation, invalidate }
}

function deleteDialogCopy(target: DeleteTarget | null) {
  if (target?.kind === 'all') {
    return {
      title: 'Borrar notificaciones',
      message:
        'Se borrarán todas tus notificaciones. Esta acción no se puede deshacer.',
      confirmLabel: 'Borrar todas',
    }
  }
  return {
    title: 'Eliminar notificación',
    message: '¿Eliminar esta notificación? Esta acción no se puede deshacer.',
    confirmLabel: 'Eliminar',
  }
}

function useNotificationDeletion(invalidate: () => Promise<void>): {
  isPending: boolean
  askDelete: (target: DeleteTarget) => void
  dialog: ReactNode
} {
  const [target, setTarget] = useState<DeleteTarget | null>(null)
  const mutation = useMutation({
    mutationFn: async (next: DeleteTarget) => {
      if (next.kind === 'all') return deleteAllNotifications()
      await deleteNotification(next.id)
      return 1
    },
    onSuccess: async (deleted, next) => {
      await invalidate()
      if (next.kind === 'all') {
        toast.success(`Se eliminaron ${deleted} notificaciones`)
      } else {
        toast.success('Notificación eliminada')
      }
    },
  })
  const askDelete = (next: DeleteTarget) => {
    mutation.reset()
    setTarget(next)
  }
  const close = () => {
    setTarget(null)
    mutation.reset()
  }
  const confirm = () => {
    if (!target) return
    mutation.mutate(target, { onSuccess: () => setTarget(null) })
  }
  const copy = deleteDialogCopy(target)
  const dialog = (
    <ConfirmDialog
      open={target !== null}
      title={copy.title}
      message={copy.message}
      confirmLabel={copy.confirmLabel}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={confirm}
      onClose={close}
    />
  )
  return { isPending: mutation.isPending, askDelete, dialog }
}

function canDeleteAll(
  data: NotificationPage | undefined,
  query: NotificationSearch,
): boolean {
  return Boolean(data && (query.unread === 'true' || data.total > 0))
}

function NotificationsHeader({
  unreadCount,
  canDeleteAll,
  readAllPending,
  deleteAllPending,
  onReadAll,
  onDeleteAll,
}: {
  unreadCount: number
  canDeleteAll: boolean
  readAllPending: boolean
  deleteAllPending: boolean
  onReadAll: () => void
  onDeleteAll: () => void
}) {
  return (
    <PageHeader
      title="Notificaciones"
      description="Avisos internos de tiquets, inventario y cambios de cuenta."
      actions={
        <>
          <Button
            type="button"
            variant="outline"
            disabled={unreadCount === 0 || readAllPending || deleteAllPending}
            onClick={onReadAll}
          >
            {readAllPending ? 'Marcando…' : 'Marcar todas como leídas'}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!canDeleteAll || readAllPending || deleteAllPending}
            onClick={onDeleteAll}
          >
            {deleteAllPending ? 'Borrando…' : 'Borrar todas'}
          </Button>
        </>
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
  onDelete,
  onUpdate,
}: {
  data: NotificationPage
  query: NotificationSearch
  pending: boolean
  onMarkRead: (id: string) => void
  onDelete: (id: string) => void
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
          onDelete={onDelete}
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
  const { readMutation, readAllMutation, invalidate } = useNotificationActions()
  const deletion = useNotificationDeletion(invalidate)
  const data = listQuery.data
  const rowPending = readMutation.isPending || deletion.isPending
  return (
    <>
      <NotificationsHeader
        unreadCount={data?.unreadCount ?? 0}
        canDeleteAll={canDeleteAll(data, query)}
        readAllPending={readAllMutation.isPending}
        deleteAllPending={deletion.isPending}
        onReadAll={() => readAllMutation.mutate()}
        onDeleteAll={() => deletion.askDelete({ kind: 'all' })}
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
          pending={rowPending}
          onMarkRead={(id) => readMutation.mutate(id)}
          onDelete={(id) => deletion.askDelete({ kind: 'one', id })}
          onUpdate={onUpdate}
        />
      ) : null}
      {deletion.dialog}
    </>
  )
}
