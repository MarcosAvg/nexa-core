import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import type { StatusTone } from '@/lib/status-tone'
import { cn } from '@/lib/utils'

const toneClasses: Record<StatusTone, string> = {
  neutral: 'border-border bg-muted text-foreground/80',
  info: 'border-info/20 bg-info/10 text-info dark:border-info/30 dark:bg-info/20',
  success:
    'border-success/20 bg-success/10 text-success dark:border-success/30 dark:bg-success/20',
  warning:
    'border-warning/30 bg-warning/15 text-warning-foreground dark:border-warning/30 dark:bg-warning/20 dark:text-warning',
  destructive:
    'border-destructive/20 bg-destructive/10 text-destructive dark:border-destructive/30 dark:bg-destructive/20',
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
