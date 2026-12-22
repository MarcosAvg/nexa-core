import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'

export function MediaTypeDot({
  color,
  className,
}: {
  color: string | null | undefined
  className?: string
}) {
  const option = getMediaColor(color)
  return (
    <span
      aria-hidden="true"
      className={cn('size-2.5 shrink-0 rounded-full', option.dot, className)}
    />
  )
}

export function MediaTypeLabel({
  name,
  color,
  className,
}: {
  name: string
  color?: string | null
  className?: string
}) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      <MediaTypeDot color={color} />
      <span className="truncate">{name}</span>
    </span>
  )
}
