import { useState } from 'react'

import { ButtonGrid } from '@/components/shared/button-grid'
import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

function ReasonFooter({
  confirmLabel,
  isPending,
  canConfirm,
  onConfirm,
  onClose,
}: {
  confirmLabel: string
  isPending: boolean
  canConfirm: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <ButtonGrid columns={2} className="lg:justify-end">
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={onClose}
      >
        Cancelar
      </Button>
      <Button
        type="button"
        variant="destructive"
        className="min-h-11"
        disabled={!canConfirm || isPending}
        onClick={onConfirm}
      >
        {isPending ? 'Procesando…' : confirmLabel}
      </Button>
    </ButtonGrid>
  )
}

export function TicketReasonDialog({
  title,
  prompt,
  confirmLabel,
  isPending,
  error,
  onConfirm,
  onClose,
}: {
  title: string
  prompt: string
  confirmLabel: string
  isPending: boolean
  error: unknown
  onConfirm: (reason: string) => void
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      size="md"
      footer={
        <ReasonFooter
          confirmLabel={confirmLabel}
          isPending={isPending}
          canConfirm={Boolean(reason.trim())}
          onConfirm={() => onConfirm(reason.trim())}
          onClose={onClose}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{prompt}</p>
        <div className="flex flex-col gap-2">
          <label htmlFor="ticket-reason" className="text-sm font-medium">
            Motivo
          </label>
          <Textarea
            id="ticket-reason"
            maxLength={1000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        {error ? <ErrorAlert error={error} /> : null}
      </div>
    </Modal>
  )
}
