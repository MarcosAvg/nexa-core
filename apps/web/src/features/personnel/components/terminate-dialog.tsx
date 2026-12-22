import { useState } from 'react'

import { ButtonGrid } from '@/components/shared/button-grid'
import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'

function TerminateFooter({
  mediaAction,
  isPending,
  onConfirm,
  onClose,
}: {
  mediaAction: 'return' | 'retire'
  isPending: boolean
  onConfirm: (mediaAction: 'return' | 'retire') => void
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
        disabled={isPending}
        onClick={() => onConfirm(mediaAction)}
      >
        {isPending ? 'Procesando…' : 'Confirmar baja'}
      </Button>
    </ButtonGrid>
  )
}

export function TerminateDialog({
  open,
  isPending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean
  isPending: boolean
  error: unknown
  onConfirm: (mediaAction: 'return' | 'retire') => void
  onClose: () => void
}) {
  const [mediaAction, setMediaAction] = useState<'return' | 'retire'>('return')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Dar de baja a la persona"
      size="md"
      footer={
        <TerminateFooter
          mediaAction={mediaAction}
          isPending={isPending}
          onConfirm={onConfirm}
          onClose={onClose}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Los medios activos se desasignarán. Elige su destino; la baja puede
          revertirse después sin reasignar medios automáticamente.
        </p>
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
        {error ? <ErrorAlert error={error} /> : null}
      </div>
    </Modal>
  )
}
