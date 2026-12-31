import { createContext, useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { cn } from '@/lib/utils'

export const ModalFooterContext = createContext<HTMLElement | null>(null)

export function ModalFooter({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const target = useContext(ModalFooterContext)
  if (target) {
    return createPortal(
      <div
        className={cn(
          'flex flex-col gap-2 border-t border-border bg-card px-5 py-4 pb-[max(1rem,var(--app-safe-bottom))] sm:px-6',
          className,
        )}
      >
        {children}
      </div>,
      target,
    )
  }
  return (
    <div
      className={cn(
        'sticky bottom-0 z-10 -mx-4 -mb-4 mt-2 flex flex-col gap-2 rounded-b-xl border-t border-border bg-card/95 p-4 backdrop-blur',
        className,
      )}
    >
      {children}
    </div>
  )
}
