import { Link } from '@tanstack/react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useDetailPanel } from '@/lib/detail-panel'
import {
  formatNotificationDate,
  notificationEventLabel,
  notificationLink,
  type NotificationLink,
} from '../domain/notifications'
import { useMarkNotificationOnOpen } from '../hooks/use-mark-notification-on-open'
import type { NotificationItem } from '../schemas'

function TargetLink({
  link,
  onOpen,
}: {
  link: NotificationLink
  onOpen?: () => void
}) {
  const { openPerson, openMedia } = useDetailPanel()
  if (link.kind === 'ticket') {
    return (
      <Button asChild variant="outline" size="sm">
        <Link to="/tiquets/$id" params={{ id: link.id }} onClick={onOpen}>
          Ver tiquet
        </Link>
      </Button>
    )
  }
  if (link.kind === 'media') {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          openMedia(link.id)
          onOpen?.()
        }}
      >
        Ver medio
      </Button>
    )
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => {
        openPerson(link.id)
        onOpen?.()
      }}
    >
      Ver persona
    </Button>
  )
}

function NotificationRow({
  item,
  pending,
  onMarkRead,
  onDelete,
}: {
  item: NotificationItem
  pending: boolean
  onMarkRead: (id: string) => void
  onDelete: (id: string) => void
}) {
  const link = notificationLink(item)
  const markOnOpen = useMarkNotificationOnOpen(item.id, item.readAt)
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3 text-sm ${
        item.readAt ? '' : 'bg-muted/50'
      }`}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">
            {notificationEventLabel(item.eventType)}
          </p>
          {!item.readAt ? <Badge variant="secondary">No leída</Badge> : null}
        </div>
        <p className="text-xs text-muted-foreground">
          {formatNotificationDate(item.createdAt)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {link ? <TargetLink link={link} onOpen={markOnOpen} /> : null}
        {!item.readAt ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => onMarkRead(item.id)}
          >
            Marcar como leída
          </Button>
        ) : null}
        <Button
          type="button"
          variant="destructive"
          size="sm"
          disabled={pending}
          onClick={() => onDelete(item.id)}
        >
          Eliminar
        </Button>
      </div>
    </div>
  )
}

export function NotificationsList({
  items,
  pending,
  onMarkRead,
  onDelete,
}: {
  items: NotificationItem[]
  pending: boolean
  onMarkRead: (id: string) => void
  onDelete: (id: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => (
        <NotificationRow
          key={item.id}
          item={item}
          pending={pending}
          onMarkRead={onMarkRead}
          onDelete={onDelete}
        />
      ))}
    </div>
  )
}
