import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

const COLUMNS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
}

/** Fila de acciones: rejilla en móvil y fila envolvente desde `lg`. */
export function ButtonGrid({
  columns = 2,
  className,
  children,
}: {
  columns?: 1 | 2 | 3 | 4
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'grid gap-2 lg:flex lg:flex-wrap lg:items-center',
        COLUMNS[columns],
        className,
      )}
    >
      {children}
    </div>
  )
}
