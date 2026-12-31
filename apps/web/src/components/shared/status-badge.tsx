import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import type { StatusTone } from '@/lib/status-tone'
import { cn } from '@/lib/utils'

const toneClasses: Record<StatusTone, string> = {
  neutral: 'border-border bg-muted text-foreground/80',
  info: 'border-info/25 bg-info/10 text-info dark:border-info/35 dark:bg-info/20',
  success:
    'border-success/25 bg-success/10 text-success dark:border-success/35 dark:bg-success/20',
  warning:
    'border-warning/35 bg-warning/15 text-warning-foreground dark:border-warning/35 dark:bg-warning/20 dark:text-warning',
  destructive:
    'border-destructive/25 bg-destructive/10 text-destructive dark:border-destructive/35 dark:bg-destructive/20',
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
