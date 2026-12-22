import type { ReactNode } from 'react'

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

export function DetailPanel({
  open,
  title,
  subtitle,
  badges,
  actions,
  onClose,
  children,
}: {
  open: boolean
  title: string
  subtitle?: string
  badges?: ReactNode
  actions?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        aria-describedby={undefined}
        className="inset-x-0 bottom-0 max-h-[92dvh] rounded-t-2xl sm:inset-y-0 sm:right-0 sm:bottom-auto sm:left-auto sm:h-full sm:max-h-none sm:w-[min(56rem,calc(100vw-4rem))] sm:max-w-none sm:rounded-none sm:border-l"
      >
        <SheetHeader className="shrink-0 gap-3 border-b p-4 pr-14 sm:p-6 sm:pr-14">
          <div className="flex flex-col gap-1">
            <SheetTitle className="text-xl sm:text-2xl">{title}</SheetTitle>
            {subtitle ? (
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
          {badges ? <div className="flex flex-wrap gap-2">{badges}</div> : null}
          {actions ? (
            <div className="flex flex-wrap gap-2">{actions}</div>
          ) : null}
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  )
}
