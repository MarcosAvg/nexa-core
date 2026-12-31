import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorAlert } from '@/components/shared/error-alert'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import {
  cancelTicket,
  pauseTicket,
  rejectTicket,
  resumeTicket,
  startTicket,
} from '../api/tickets-api'
import type { Capability } from '@/features/auth'
import {
  canCancelTicket,
  canManageTicket,
  ticketRequiredCapability,
} from '../domain/ticket-rules'
import type { TicketDetail } from '../schemas'
import {
  AttendActions,
  type DialogKind,
  type TicketAction,
} from './ticket-attend-actions'
import { TicketReasonDialog } from './ticket-reason-dialog'
import { TicketResolveDialog } from './ticket-resolve-dialog'

function runTicketAction(ticketId: string, action: TicketAction) {
  if (action.kind === 'start') return startTicket(ticketId)
  if (action.kind === 'resume') return resumeTicket(ticketId)
  if (action.kind === 'cancel') return cancelTicket(ticketId)
  if (action.kind === 'pause') return pauseTicket(ticketId, action.reason)
  return rejectTicket(ticketId, action.reason)
}

function TransitionDialogs({
  ticket,
  dialog,
  showCancel,
  pending,
  error,
  onAction,
  onClose,
}: {
  ticket: TicketDetail
  dialog: DialogKind
  showCancel: boolean
  pending: boolean
  error: unknown
  onAction: (action: TicketAction) => void
  onClose: () => void
}) {
  return (
    <>
      {dialog === 'pause' ? (
        <TicketReasonDialog
          title="Pausar tiquet"
          prompt="El tiquet quedará en pausa hasta que se reanude."
          confirmLabel="Pausar"
          isPending={pending}
          error={error}
          onConfirm={(reason) => onAction({ kind: 'pause', reason })}
          onClose={onClose}
        />
      ) : null}
      {dialog === 'reject' ? (
        <TicketReasonDialog
          title="Rechazar tiquet"
          prompt="El tiquet se cerrará sin cambiar el inventario."
          confirmLabel="Rechazar"
          isPending={pending}
          error={error}
          onConfirm={(reason) => onAction({ kind: 'reject', reason })}
          onClose={onClose}
        />
      ) : null}
      {dialog === 'resolve' ? (
        <TicketResolveDialog ticket={ticket} onClose={onClose} />
      ) : null}
      <ConfirmDialog
        open={showCancel}
        title="Cancelar tiquet"
        message="El tiquet se cerrará sin cambiar el inventario."
        confirmLabel="Cancelar tiquet"
        isPending={pending}
        error={error}
        onConfirm={() => onAction({ kind: 'cancel' })}
        onClose={onClose}
      />
    </>
  )
}

function useTicketTransitions(ticketId: string) {
  const queryClient = useQueryClient()
  const [dialog, setDialog] = useState<DialogKind>(null)
  const [showCancel, setShowCancel] = useState(false)
  const mutation = useMutation({
    mutationFn: (action: TicketAction) => runTicketAction(ticketId, action),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      toast.success('Tiquet actualizado')
      setDialog(null)
      setShowCancel(false)
    },
  })
  const closeDialog = () => {
    setDialog(null)
    setShowCancel(false)
    mutation.reset()
  }
  return {
    dialog,
    setDialog,
    showCancel,
    setShowCancel,
    mutation,
    closeDialog,
  }
}

function ticketPermissions(
  ticket: TicketDetail,
  userId: string | undefined,
  can: (capability: Capability) => boolean,
) {
  const canAttend =
    can('tickets.attend') && can(ticketRequiredCapability(ticket.type))
  return {
    canManage: canManageTicket({
      status: ticket.status,
      attendingById: ticket.attendingById,
      attendingOwnerEligible: ticket.attendingOwnerEligible,
      canAttend,
      userId,
    }),
    canCancel: canCancelTicket(ticket.status, ticket.requesterId, userId),
  }
}

function TicketActionButtons({
  ticket,
  permissions,
  transitions,
}: {
  ticket: TicketDetail
  permissions: ReturnType<typeof ticketPermissions>
  transitions: ReturnType<typeof useTicketTransitions>
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {permissions.canManage ? (
        <AttendActions
          status={ticket.status}
          pending={transitions.mutation.isPending}
          onAction={(action) => transitions.mutation.mutate(action)}
          onOpen={transitions.setDialog}
        />
      ) : null}
      {permissions.canCancel ? (
        <Button
          type="button"
          variant="outline"
          disabled={transitions.mutation.isPending}
          onClick={() => transitions.setShowCancel(true)}
        >
          Cancelar tiquet
        </Button>
      ) : null}
    </div>
  )
}

export function TicketTransitionControls({ ticket }: { ticket: TicketDetail }) {
  const { user, can } = useAuth()
  const transitions = useTicketTransitions(ticket.id)
  const permissions = ticketPermissions(ticket, user?.id, can)
  if (!permissions.canManage && !permissions.canCancel) return null
  const errorVisible =
    Boolean(transitions.mutation.error) &&
    !transitions.dialog &&
    !transitions.showCancel
  return (
    <>
      <TicketActionButtons
        ticket={ticket}
        permissions={permissions}
        transitions={transitions}
      />
      {errorVisible ? <ErrorAlert error={transitions.mutation.error} /> : null}
      <TransitionDialogs
        ticket={ticket}
        dialog={transitions.dialog}
        showCancel={transitions.showCancel}
        pending={transitions.mutation.isPending}
        error={transitions.mutation.error}
        onAction={(action) => transitions.mutation.mutate(action)}
        onClose={transitions.closeDialog}
      />
    </>
  )
}
