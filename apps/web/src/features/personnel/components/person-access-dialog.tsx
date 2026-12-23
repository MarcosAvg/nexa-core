import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { Modal } from '@/components/shared/modal'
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
  if (query.error) return <ErrorAlert error={query.error} />
  if (query.isLoading) return <LoadingList rows={3} />
  if (!query.data) return null
  return (
    <PersonAccessForm
      options={query.data}
      person={person}
      pending={mutation.isPending}
      error={mutation.error}
      submitLabel={canManage ? 'Guardar accesos' : 'Solicitar cambio'}
      pendingLabel={canManage ? 'Guardando…' : 'Enviando…'}
      onCancel={onClose}
      onSubmit={(input) => mutation.mutate(input)}
    />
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
