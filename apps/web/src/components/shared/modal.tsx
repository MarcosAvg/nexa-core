import { XIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { ModalFooterContext } from './modal-footer'

const fullScreenOnMobile =
  'max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none'

function HiddenHeader({
  title,
  description,
}: {
  title: string
  description?: string
}) {
  return (
    <div className="sr-only">
      <DialogTitle>{title}</DialogTitle>
      {description ? (
        <DialogDescription>{description}</DialogDescription>
      ) : null}
    </div>
  )
}

function ModalHeader({
  title,
  description,
}: {
  title: string
  description?: string
}) {
  return (
    <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border bg-card px-5 py-4 sm:px-6 sm:py-5">
      <div className="flex min-w-0 flex-col gap-1">
        <DialogTitle className="text-lg font-semibold tracking-tight sm:text-xl">
          {title}
        </DialogTitle>
        {description ? (
          <DialogDescription className="text-sm leading-relaxed">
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
          className="-mt-1 -mr-1 size-11 shrink-0"
        >
          <XIcon aria-hidden="true" />
        </Button>
      </DialogClose>
    </div>
  )
}

function ModalSurface({
  title,
  description,
  hideHeader,
  bodyClassName,
  footerTarget,
  setFooterTarget,
  children,
}: {
  title: string
  description?: string
  hideHeader: boolean
  bodyClassName?: string
  footerTarget: HTMLDivElement | null
  setFooterTarget: (node: HTMLDivElement | null) => void
  children: ReactNode
}) {
  return (
    <ModalFooterContext.Provider value={footerTarget}>
      {hideHeader ? (
        <HiddenHeader title={title} description={description} />
      ) : (
        <ModalHeader title={title} description={description} />
      )}
      <div
        className={cn(
          'min-h-0 flex-1 overflow-y-auto bg-background p-4 sm:p-6',
          bodyClassName,
        )}
      >
        {children}
      </div>
      <div
        ref={setFooterTarget}
        data-slot="modal-footer"
        className="shrink-0 empty:hidden"
      />
    </ModalFooterContext.Provider>
  )
}

export function Modal({
  open,
  onClose,
  title,
  description,
  className,
  bodyClassName,
  contentRef,
  hideHeader = false,
  fullScreenOnMobile: fullScreen = false,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  className?: string
  bodyClassName?: string
  contentRef?: React.Ref<HTMLDivElement>
  hideHeader?: boolean
  fullScreenOnMobile?: boolean
  children: ReactNode
}) {
  const [footerTarget, setFooterTarget] = useState<HTMLDivElement | null>(null)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <DialogContent
        ref={contentRef}
        showCloseButton={false}
        aria-describedby={undefined}
        className={cn(
          'flex max-h-[85svh] w-[calc(100%-2rem)] max-w-lg flex-col gap-0 overflow-hidden p-0',
          fullScreen && fullScreenOnMobile,
          className,
        )}
      >
        <ModalSurface
          title={title}
          description={description}
          hideHeader={hideHeader}
          bodyClassName={bodyClassName}
          footerTarget={footerTarget}
          setFooterTarget={setFooterTarget}
        >
          {children}
        </ModalSurface>
      </DialogContent>
    </Dialog>
  )
}
