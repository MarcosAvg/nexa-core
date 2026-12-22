import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import type { StatusTone } from '@/lib/status-tone'
import { cn } from '@/lib/utils'

const toneClasses: Record<StatusTone, string> = {
  neutral: 'bg-muted text-foreground/80',
  info: 'bg-info/10 text-info dark:bg-info/20',
  success: 'bg-success/10 text-success dark:bg-success/20',
  warning:
    'bg-warning/15 text-warning-foreground dark:bg-warning/20 dark:text-warning',
  destructive: 'bg-destructive/10 text-destructive dark:bg-destructive/20',
}

/** Insignia de estado con tinte suave según el semántico del dominio. */
export function StatusBadge({
  tone,
  children,
  className,
}: {
  tone: StatusTone
  children: ReactNode
  className?: string
}) {
  return (
    <Badge
      variant="secondary"
      className={cn('rounded-full', toneClasses[tone], className)}
    >
      {children}
    </Badge>
  )
}
