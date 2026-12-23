import { Link } from '@tanstack/react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { mediaSearchSchema } from '@/features/media'
import { personnelSearchSchema } from '@/features/personnel'
import {
  formatNotificationDate,
  notificationEventLabel,
  notificationLink,
  type NotificationLink,
} from '../domain/notifications'
import { useMarkNotificationOnOpen } from '../hooks/use-mark-notification-on-open'
import type { NotificationItem } from '../schemas'

const emptyMediaSearch = mediaSearchSchema.parse({})
const emptyPersonnelSearch = personnelSearchSchema.parse({})

function TargetLink({
  link,
  onOpen,
}: {
  link: NotificationLink
  onOpen?: () => void
}) {
  if (link.kind === 'ticket') {
    return (
      <Button asChild variant="outline" size="sm">
        <Link to="/tiquetes/$id" params={{ id: link.id }} onClick={onOpen}>
          Ver tiquete
        </Link>
      </Button>
    )
  }
  if (link.kind === 'media') {
    return (
      <Button asChild variant="outline" size="sm">
        <Link
          to="/medios"
          search={{ ...emptyMediaSearch, detailId: link.id }}
          onClick={onOpen}
        >
          Ver medio
        </Link>
      </Button>
    )
  }
  return (
    <Button asChild variant="outline" size="sm">
      <Link
        to="/personal"
        search={{ ...emptyPersonnelSearch, detailId: link.id }}
        onClick={onOpen}
      >
        Ver persona
      </Link>
    </Button>
  )
}

function NotificationRow({
  item,
  pending,
  onMarkRead,
}: {
  item: NotificationItem
  pending: boolean
  onMarkRead: (id: string) => void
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
      </div>
    </div>
  )
}

export function NotificationsList({
  items,
  pending,
  onMarkRead,
}: {
  items: NotificationItem[]
  pending: boolean
  onMarkRead: (id: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => (
        <NotificationRow
          key={item.id}
          item={item}
          pending={pending}
          onMarkRead={onMarkRead}
        />
      ))}
    </div>
  )
}
