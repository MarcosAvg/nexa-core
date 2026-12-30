import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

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
    <Modal open onClose={onClose} title={title}>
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
      </div>
      <ModalFooter>
        {error ? <ErrorAlert error={error} /> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!reason.trim() || isPending}
            onClick={() => onConfirm(reason.trim())}
          >
            {isPending ? 'Procesando…' : confirmLabel}
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  )
}
