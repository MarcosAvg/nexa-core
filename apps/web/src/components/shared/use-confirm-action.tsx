import { useState, type ReactNode } from 'react'

import { ConfirmDialog, type ConfirmTone } from './confirm-dialog'

export type ConfirmRequest = {
  title: string
  message: string
  details?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: ConfirmTone
  onConfirm: () => void
}

export function useConfirmAction() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null)
  const ask = (next: ConfirmRequest) => setRequest(next)
  const close = () => setRequest(null)
  const dialog = request ? (
    <ConfirmDialog
      open
      title={request.title}
      message={request.message}
      confirmLabel={request.confirmLabel}
      cancelLabel={request.cancelLabel}
      tone={request.tone}
      isPending={false}
      onConfirm={() => {
        const current = request
        setRequest(null)
        current.onConfirm()
      }}
      onClose={close}
    >
      {request.details}
    </ConfirmDialog>
  ) : null
  return { ask, close, dialog }
}

export function TicketRequestNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-warning/30 bg-warning-soft p-2.5 text-xs text-warning-foreground">
      {children}
    </p>
  )
}
