import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import type { StatusTone } from '@/lib/status-tone'
import { cn } from '@/lib/utils'

const toneClasses: Record<StatusTone, string> = {
  neutral: 'border-border bg-muted text-foreground/80',
  info: 'border-info/30 bg-info-soft text-info',
  success: 'border-success/30 bg-success-soft text-success',
  warning:
    'border-warning/40 bg-warning-soft text-warning-foreground dark:text-warning',
  destructive: 'border-destructive/30 bg-destructive-soft text-destructive',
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
