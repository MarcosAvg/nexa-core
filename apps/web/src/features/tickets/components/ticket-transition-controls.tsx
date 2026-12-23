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
import {
  canCancelTicket,
  ticketRequiredCapability,
} from '../domain/ticket-rules'
import type { TicketDetail } from '../schemas'
import { TicketReasonDialog } from './ticket-reason-dialog'
import { TicketResolveDialog } from './ticket-resolve-dialog'

type TicketAction =
  | { kind: 'start' }
  | { kind: 'resume' }
  | { kind: 'pause'; reason: string }
  | { kind: 'reject'; reason: string }
  | { kind: 'cancel' }

type DialogKind = 'pause' | 'reject' | 'resolve' | null

function runTicketAction(ticketId: string, action: TicketAction) {
  if (action.kind === 'start') return startTicket(ticketId)
  if (action.kind === 'resume') return resumeTicket(ticketId)
  if (action.kind === 'cancel') return cancelTicket(ticketId)
  if (action.kind === 'pause') return pauseTicket(ticketId, action.reason)
  return rejectTicket(ticketId, action.reason)
}

function ActionButton({
  label,
  variant = 'default',
  pending,
  onClick,
}: {
  label: string
  variant?: 'default' | 'outline'
  pending: boolean
  onClick: () => void
}) {
  return (
    <Button
      type="button"
      variant={variant}
      disabled={pending}
      onClick={onClick}
    >
      {label}
    </Button>
  )
}

function OpenActions({
  pending,
  onAction,
  onOpen,
}: {
  pending: boolean
  onAction: (action: TicketAction) => void
  onOpen: (dialog: DialogKind) => void
}) {
  return (
    <>
      <ActionButton
        label="Atender"
        pending={pending}
        onClick={() => onAction({ kind: 'start' })}
      />
      <ActionButton
        label="Rechazar"
        variant="outline"
        pending={pending}
        onClick={() => onOpen('reject')}
      />
    </>
  )
}

function InProgressActions({
  pending,
  onOpen,
}: {
  pending: boolean
  onOpen: (dialog: DialogKind) => void
}) {
  return (
    <>
      <ActionButton
        label="Pausar"
        variant="outline"
        pending={pending}
        onClick={() => onOpen('pause')}
      />
      <ActionButton
        label="Resolver"
        pending={pending}
        onClick={() => onOpen('resolve')}
      />
      <ActionButton
        label="Rechazar"
        variant="outline"
        pending={pending}
        onClick={() => onOpen('reject')}
      />
    </>
  )
}

function PausedActions({
  pending,
  onAction,
  onOpen,
}: {
  pending: boolean
  onAction: (action: TicketAction) => void
  onOpen: (dialog: DialogKind) => void
}) {
  return (
    <>
      <ActionButton
        label="Reanudar"
        variant="outline"
        pending={pending}
        onClick={() => onAction({ kind: 'resume' })}
      />
      <ActionButton
        label="Resolver"
        pending={pending}
        onClick={() => onOpen('resolve')}
      />
      <ActionButton
        label="Rechazar"
        variant="outline"
        pending={pending}
        onClick={() => onOpen('reject')}
      />
    </>
  )
}

function AttendActions({
  status,
  pending,
  onAction,
  onOpen,
}: {
  status: string
  pending: boolean
  onAction: (action: TicketAction) => void
  onOpen: (dialog: DialogKind) => void
}) {
  if (status === 'open') {
    return <OpenActions pending={pending} onAction={onAction} onOpen={onOpen} />
  }
  if (status === 'in_progress') {
    return <InProgressActions pending={pending} onOpen={onOpen} />
  }
  if (status === 'paused') {
    return (
      <PausedActions pending={pending} onAction={onAction} onOpen={onOpen} />
    )
  }
  return null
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

export function TicketTransitionControls({ ticket }: { ticket: TicketDetail }) {
  const queryClient = useQueryClient()
  const { user, can } = useAuth()
  const [dialog, setDialog] = useState<DialogKind>(null)
  const [showCancel, setShowCancel] = useState(false)
  const mutation = useMutation({
    mutationFn: (action: TicketAction) => runTicketAction(ticket.id, action),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
      toast.success('Tiquet actualizado')
      setDialog(null)
      setShowCancel(false)
    },
  })
  const canAttend =
    can('tickets.attend') && can(ticketRequiredCapability(ticket.type))
  const canCancel = canCancelTicket(ticket.status, ticket.requesterId, user?.id)
  const closeDialog = () => {
    setDialog(null)
    setShowCancel(false)
    mutation.reset()
  }
  if (!canAttend && !canCancel) return null
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {canAttend ? (
          <AttendActions
            status={ticket.status}
            pending={mutation.isPending}
            onAction={(action) => mutation.mutate(action)}
            onOpen={setDialog}
          />
        ) : null}
        {canCancel ? (
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => setShowCancel(true)}
          >
            Cancelar tiquet
          </Button>
        ) : null}
      </div>
      {mutation.error && !dialog && !showCancel ? (
        <ErrorAlert error={mutation.error} />
      ) : null}
      <TransitionDialogs
        ticket={ticket}
        dialog={dialog}
        showCancel={showCancel}
        pending={mutation.isPending}
        error={mutation.error}
        onAction={(action) => mutation.mutate(action)}
        onClose={closeDialog}
      />
    </>
  )
}
