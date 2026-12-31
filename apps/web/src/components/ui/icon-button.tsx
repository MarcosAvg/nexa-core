import type { MouseEvent, ReactNode } from 'react'

import { cn } from '@/lib/utils'
import { Button } from './button'

export type IconButtonTone =
  'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'destructive'

const toneClasses: Record<IconButtonTone, string> = {
  neutral: 'text-muted-foreground hover:bg-muted hover:text-foreground',
  primary: 'text-muted-foreground hover:bg-accent hover:text-primary',
  info: 'text-muted-foreground hover:bg-info-soft hover:text-info',
  success: 'text-muted-foreground hover:bg-success-soft hover:text-success',
  warning:
    'text-muted-foreground hover:bg-warning-soft hover:text-warning-foreground dark:hover:text-warning',
  destructive:
    'text-muted-foreground hover:bg-destructive-soft hover:text-destructive',
}

/** Botón de solo icono, sin borde, con tono semántico al pasar el cursor. */
export function IconButton({
  label,
  icon,
  tone = 'neutral',
  size = 'md',
  disabled,
  onClick,
  className,
}: {
  label: string
  icon: ReactNode
  tone?: IconButtonTone
  size?: 'sm' | 'md'
  disabled?: boolean
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
  className?: string
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'border-transparent shadow-none disabled:pointer-events-auto disabled:cursor-not-allowed',
        size === 'sm' ? 'size-9' : 'size-11',
        toneClasses[tone],
        className,
      )}
    >
      {icon}
    </Button>
  )
}
