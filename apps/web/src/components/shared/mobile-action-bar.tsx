import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

/** Barra fija inferior para acciones primarias de una vista de detalle en móvil. */
export function MobileActionBar({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'fixed inset-x-4 bottom-[calc(0.5rem+var(--app-safe-bottom))] z-40 rounded-2xl border border-sidebar-border bg-background/95 p-2 shadow-xs backdrop-blur lg:hidden',
        className,
      )}
    >
      {children}
    </div>
  )
}
