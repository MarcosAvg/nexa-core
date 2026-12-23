import {
  TicketRequestNote,
  useConfirmAction,
  type ConfirmRequest,
} from '@/components/shared/use-confirm-action'
import type { Personnel } from '../schemas'

function blockRequest(
  personName: string,
  canManage: boolean,
  onConfirm: () => void,
): ConfirmRequest {
  return {
    title: 'Bloquear persona',
    message: `Se bloqueará a ${personName}.`,
    confirmLabel: canManage ? 'Bloquear' : 'Crear tiquet',
    tone: 'warning',
    details: canManage ? (
      <p className="text-xs text-muted-foreground">
        La persona y sus medios activos pasarán a bloqueados.
      </p>
    ) : (
      <TicketRequestNote>
        Se creará un tiquet de bloqueo. La persona no cambiará hasta que una
        persona autorizada lo atienda.
      </TicketRequestNote>
    ),
    onConfirm,
  }
}

function statusRequest(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
): ConfirmRequest {
  return { title, message, confirmLabel, tone: 'success', onConfirm }
}

export function buildPersonnelActionProps(input: {
  data: Personnel
  canManage: boolean
  pending: boolean
  mutate: (action: 'block' | 'unblock' | 'reactivate') => void
  confirm: ReturnType<typeof useConfirmAction>
  setShowForm: (value: boolean) => void
  setShowTerminate: (value: boolean) => void
}) {
  const {
    data,
    canManage,
    pending,
    mutate,
    confirm,
    setShowForm,
    setShowTerminate,
  } = input
  const personName = `${data.firstName} ${data.lastName}`
  return {
    person: data,
    pending,
    onEdit: () => setShowForm(true),
    onBlock: () =>
      confirm.ask(blockRequest(personName, canManage, () => mutate('block'))),
    onUnblock: () =>
      confirm.ask(
        statusRequest(
          'Desbloquear persona',
          `Se desbloqueará a ${personName}.`,
          'Desbloquear',
          () => mutate('unblock'),
        ),
      ),
    onReactivate: () =>
      confirm.ask(
        statusRequest(
          'Reactivar persona',
          `Se reactivará a ${personName}.`,
          'Reactivar',
          () => mutate('reactivate'),
        ),
      ),
    onTerminate: () => setShowTerminate(true),
  }
}
