import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { Modal } from '@/components/shared/modal'
import {
  TicketRequestNote,
  useConfirmAction,
} from '@/components/shared/use-confirm-action'
import { useAuth } from '@/features/auth'
import { notifyTicketCreated } from '@/lib/ticket-notice'
import {
  fetchPersonAccessOptions,
  replacePersonAccess,
} from '../api/personnel-api'
import type { PersonAccessPayload, Personnel } from '../schemas'
import { PersonAccessForm } from './person-access-form'

function useSaveAccess(person: Personnel, onClose: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: PersonAccessPayload) =>
      replacePersonAccess(person.id, input),
    onSuccess: async (outcome) => {
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      if (outcome.kind === 'ticket') {
        await queryClient.invalidateQueries({ queryKey: ['tickets'] })
        notifyTicketCreated('Tiquet de modificación creado', outcome.duplicates)
      } else {
        toast.success('Accesos autorizados actualizados')
      }
      onClose()
    },
  })
}

function AccessDialogBody({
  person,
  canManage,
  onClose,
}: {
  person: Personnel
  canManage: boolean
  onClose: () => void
}) {
  const query = useQuery({
    queryKey: ['personnel', 'access-options'],
    queryFn: fetchPersonAccessOptions,
  })
  const mutation = useSaveAccess(person, onClose)
  const confirm = useConfirmAction()
  if (query.error) return <ErrorAlert error={query.error} />
  if (query.isLoading) return <LoadingList rows={3} />
  if (!query.data) return null
  const submit = (input: PersonAccessPayload) => {
    if (canManage) {
      mutation.mutate(input)
      return
    }
    confirm.ask({
      title: 'Solicitar cambio de accesos',
      message: `Se solicitará actualizar los accesos autorizados de ${person.firstName} ${person.lastName}.`,
      confirmLabel: 'Crear tiquet',
      tone: 'default',
      details: (
        <TicketRequestNote>
          Se creará un tiquet de modificación. Los accesos se actualizarán
          cuando una persona autorizada lo atienda.
        </TicketRequestNote>
      ),
      onConfirm: () => mutation.mutate(input),
    })
  }
  return (
    <>
      <PersonAccessForm
        options={query.data}
        person={person}
        pending={mutation.isPending}
        error={mutation.error}
        submitLabel={canManage ? 'Guardar accesos' : 'Solicitar cambio'}
        pendingLabel={canManage ? 'Guardando…' : 'Enviando…'}
        onCancel={onClose}
        onSubmit={submit}
      />
      {confirm.dialog}
    </>
  )
}

export function PersonAccessDialog({
  person,
  onClose,
}: {
  person: Personnel
  onClose: () => void
}) {
  const canManage = useAuth().can('personnel.manage')
  return (
    <Modal
      open
      onClose={onClose}
      title="Accesos autorizados"
      className="max-w-3xl"
    >
      <AccessDialogBody
        person={person}
        canManage={canManage}
        onClose={onClose}
      />
    </Modal>
  )
}
