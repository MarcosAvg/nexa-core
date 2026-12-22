import { XIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full'

const sizeClasses: Record<ModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
  full: 'max-w-full',
}

const mobileSheet =
  'max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-h-[90dvh] max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-[32px] max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0'

const mobileFullScreen =
  'max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none'

const fullScreen =
  'inset-0 top-0 left-0 h-dvh max-h-none w-full max-w-full translate-x-0 translate-y-0 rounded-none'

function ModalHeader({
  title,
  description,
}: {
  title: string
  description?: string
}) {
  return (
    <div className="flex shrink-0 items-start justify-between gap-4 bg-muted/30 px-4 py-4 sm:px-6 sm:py-5">
      <div className="flex min-w-0 flex-col gap-1">
        <DialogTitle className="text-lg font-bold tracking-tight sm:text-xl">
          {title}
        </DialogTitle>
        {description ? (
          <DialogDescription className="text-sm text-muted-foreground">
            {description}
          </DialogDescription>
        ) : null}
      </div>
      <DialogClose asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Cerrar"
          className="size-11 shrink-0"
        >
          <XIcon aria-hidden="true" />
        </Button>
      </DialogClose>
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  fullScreenOnMobile = false,
  footer,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  size?: ModalSize
  fullScreenOnMobile?: boolean
  footer?: ReactNode
  children: ReactNode
}) {
  const mobileClasses =
    size === 'full'
      ? fullScreen
      : fullScreenOnMobile
        ? mobileFullScreen
        : mobileSheet
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className={cn(
          'flex max-h-[85svh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-border/60 p-0 shadow-2xl',
          sizeClasses[size],
          mobileClasses,
        )}
      >
        <ModalHeader title={title} description={description} />
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 border-t bg-muted/30 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
            {footer}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
