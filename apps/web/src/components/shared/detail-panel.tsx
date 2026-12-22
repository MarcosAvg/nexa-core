import { XIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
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
  footer,
  onClose,
  children,
}: {
  open: boolean
  title: string
  subtitle?: string
  footer?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        showClose={false}
        aria-describedby={undefined}
        className="inset-x-0 bottom-0 max-h-[90dvh] rounded-t-3xl sm:inset-y-0 sm:right-0 sm:bottom-auto sm:left-auto sm:h-full sm:max-h-none sm:w-[min(56rem,calc(100vw-4rem))] sm:max-w-none sm:rounded-none sm:border-l"
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-muted sm:hidden"
        />
        <SheetHeader className="shrink-0 border-b bg-muted/30 p-4 pr-4 sm:p-6 sm:pr-6">
          <div className="mx-auto flex w-full max-w-3xl items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <SheetTitle className="text-lg sm:text-xl">{title}</SheetTitle>
              {subtitle ? (
                <p className="text-sm text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Cerrar"
              className="-mt-2 size-11 shrink-0"
              onClick={onClose}
            >
              <XIcon aria-hidden="true" />
            </Button>
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto w-full max-w-3xl">{children}</div>
        </div>
        {footer ? (
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t bg-muted/30 px-4 py-3 pb-[max(0.75rem,var(--app-safe-bottom))] sm:px-6">
            {footer}
          </footer>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
