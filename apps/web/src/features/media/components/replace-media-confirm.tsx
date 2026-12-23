import type { FormEvent } from 'react'

import {
  TicketRequestNote,
  useConfirmAction,
} from '@/components/shared/use-confirm-action'

export function useReplaceMediaSubmit(input: {
  canManage: boolean
  mediaLabel: string
  personName: string
  destination: string
  canSubmit: boolean
  onConfirm: () => void
}) {
  const { canManage, mediaLabel, personName, destination, canSubmit } = input
  const confirm = useConfirmAction()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!canSubmit) return
    confirm.ask({
      title: canManage ? 'Reponer medio' : 'Solicitar reposición',
      message: canManage
        ? `Se repondrá ${mediaLabel} de ${personName}.`
        : `Se solicitará reponer ${mediaLabel} de ${personName}.`,
      confirmLabel: canManage ? 'Reponer' : 'Crear tiquet',
      tone: 'warning',
      details: canManage ? (
        <p className="text-xs text-muted-foreground">
          El medio anterior quedará {destination} y el nuevo quedará asignado a
          la persona.
        </p>
      ) : (
        <TicketRequestNote>
          Se creará un tiquet de reposición. El cambio se aplicará cuando una
          persona autorizada lo atienda.
        </TicketRequestNote>
      ),
      onConfirm: input.onConfirm,
    })
  }
  return { submit, confirmDialog: confirm.dialog }
}
