import { getMediaColor } from '@/lib/media-colors'
import { cn } from '@/lib/utils'

export function MediaTypeLabel({
  name,
  color,
  variant = 'inline',
  className,
}: {
  name: string
  color?: string | null
  variant?: 'inline' | 'badge'
  className?: string
}) {
  const option = getMediaColor(color)
  if (variant === 'badge') {
    return (
      <span
        className={cn(
          'inline-flex max-w-full items-center rounded-md border px-2 py-0.5 text-xs font-medium',
          option.soft,
          className,
        )}
      >
        <span className="truncate">{name}</span>
      </span>
    )
  }
  return (
    <span className={cn('inline-flex min-w-0 items-center', className)}>
      <span className="truncate">{name}</span>
    </span>
  )
}
