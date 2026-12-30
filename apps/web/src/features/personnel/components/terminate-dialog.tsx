import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import { TicketRequestNote } from '@/components/shared/use-confirm-action'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'

function TicketNotice({ ticketRequested }: { ticketRequested: boolean }) {
  if (!ticketRequested) return null
  return (
    <TicketRequestNote>
      Se creará un tiquet de baja. La persona no cambiará hasta que una persona
      autorizada lo atienda.
    </TicketRequestNote>
  )
}

function TerminateFooter({
  error,
  isPending,
  mediaAction,
  onConfirm,
  onClose,
}: {
  error: unknown
  isPending: boolean
  mediaAction: 'return' | 'retire'
  onConfirm: (mediaAction: 'return' | 'retire') => void
  onClose: () => void
}) {
  return (
    <ModalFooter>
      {error ? <ErrorAlert error={error} /> : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={isPending}
          onClick={() => onConfirm(mediaAction)}
        >
          {isPending ? 'Procesando…' : 'Confirmar baja'}
        </Button>
      </div>
    </ModalFooter>
  )
}

export function TerminateDialog({
  open,
  isPending,
  error,
  ticketRequested = false,
  onConfirm,
  onClose,
}: {
  open: boolean
  isPending: boolean
  error: unknown
  ticketRequested?: boolean
  onConfirm: (mediaAction: 'return' | 'retire') => void
  onClose: () => void
}) {
  const [mediaAction, setMediaAction] = useState<'return' | 'retire'>('return')
  return (
    <Modal open={open} onClose={onClose} title="Dar de baja a la persona">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Los medios activos se desasignarán. Elige su destino; la baja puede
          revertirse después sin reasignar medios automáticamente.
        </p>
        <TicketNotice ticketRequested={ticketRequested} />
        <div className="flex flex-col gap-2">
          <label htmlFor="terminate-media" className="text-sm font-medium">
            Destino de los medios activos
          </label>
          <Select
            id="terminate-media"
            value={mediaAction}
            onChange={(event) =>
              setMediaAction(
                event.target.value === 'retire' ? 'retire' : 'return',
              )
            }
          >
            <option value="return">Devolver a disponibles</option>
            <option value="retire">Dar de baja definitiva</option>
          </Select>
        </div>
      </div>
      <TerminateFooter
        error={error}
        isPending={isPending}
        mediaAction={mediaAction}
        onConfirm={onConfirm}
        onClose={onClose}
      />
    </Modal>
  )
}
