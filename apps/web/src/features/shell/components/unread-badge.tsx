import { cn } from '@/lib/utils'

export function unreadCountText(count: number): string {
  return count > 99 ? '99+' : String(count)
}

export function unreadCountLabel(count: number): string {
  return count > 0 ? `${count} notificaciones no leídas` : 'Notificaciones'
}

export function UnreadBadge({
  count,
  className,
}: {
  count: number
  className?: string
}) {
  if (count <= 0) return null
  return (
    <span
      aria-label={unreadCountLabel(count)}
      className={cn(
        'inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-semibold text-primary-foreground',
        className,
      )}
    >
      {unreadCountText(count)}
    </span>
  )
}
