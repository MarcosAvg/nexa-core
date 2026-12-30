import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { Modal } from '@/components/shared/modal'
import { ModalFooter } from '@/components/shared/modal-footer'
import {
  useConfirmAction,
  type ConfirmRequest,
} from '@/components/shared/use-confirm-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { auditKeys } from '@/lib/query-keys'
import { purgeAuditEvents } from '../api/audit-api'

function purgeRequest(cutoff: string, onConfirm: () => void): ConfirmRequest {
  return {
    title: 'Confirmar purga de auditoría',
    message: `Se eliminarán los eventos anteriores a ${cutoff}.`,
    confirmLabel: 'Purgar',
    tone: 'destructive',
    details: (
      <p className="text-xs text-muted-foreground">
        La purga queda registrada y no se puede deshacer.
      </p>
    ),
    onConfirm,
  }
}

export function AuditPurgeDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [cutoff, setCutoff] = useState('')
  const confirm = useConfirmAction()
  const mutation = useMutation({
    mutationFn: () => purgeAuditEvents(new Date(cutoff).toISOString()),
    onSuccess: async (deletedCount) => {
      await queryClient.invalidateQueries({ queryKey: auditKeys.root })
      toast.success(`Se purgaron ${deletedCount} eventos`)
      onClose()
    },
  })
  const purge = () => {
    if (!cutoff) return
    confirm.ask(purgeRequest(cutoff, () => mutation.mutate()))
  }
  return (
    <>
      <Modal open onClose={onClose} title="Purgar auditoría">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Se eliminarán los eventos anteriores a la fecha indicada. La purga
            queda registrada y no se puede deshacer.
          </p>
          <div className="flex flex-col gap-2">
            <label htmlFor="audit-cutoff" className="text-sm font-medium">
              Purgar eventos anteriores a
            </label>
            <Input
              id="audit-cutoff"
              type="datetime-local"
              value={cutoff}
              onChange={(event) => setCutoff(event.target.value)}
            />
          </div>
        </div>
        <ModalFooter>
          {mutation.error ? <ErrorAlert error={mutation.error} /> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!cutoff || mutation.isPending}
              onClick={purge}
            >
              {mutation.isPending ? 'Purgando…' : 'Purgar'}
            </Button>
          </div>
        </ModalFooter>
      </Modal>
      {confirm.dialog}
    </>
  )
}
