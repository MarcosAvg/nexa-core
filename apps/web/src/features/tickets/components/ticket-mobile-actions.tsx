import { useMutation, useQueryClient } from '@tanstack/react-query'
import { EllipsisIcon } from 'lucide-react'
import { Fragment, useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorAlert } from '@/components/shared/error-alert'
import { MobileActionBar } from '@/components/shared/mobile-action-bar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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

type DialogKind = 'pause' | 'reject' | 'resolve' | null

type TicketAction =
  | { kind: 'start' }
  | { kind: 'resume' }
  | { kind: 'cancel' }
  | { kind: 'pause'; reason: string }
  | { kind: 'reject'; reason: string }

type MobileAction = {
  key: string
  label: string
  destructive?: boolean
  run: () => void
}

function runTicketAction(ticketId: string, action: TicketAction) {
  if (action.kind === 'start') return startTicket(ticketId)
  if (action.kind === 'resume') return resumeTicket(ticketId)
  if (action.kind === 'cancel') return cancelTicket(ticketId)
  if (action.kind === 'pause') return pauseTicket(ticketId, action.reason)
  return rejectTicket(ticketId, action.reason)
}

function attendActions(input: {
  ticket: TicketDetail
  mutate: (action: TicketAction) => void
  openDialog: (dialog: DialogKind) => void
}): MobileAction[] {
  const { ticket, mutate, openDialog } = input
  const actions: MobileAction[] = []
  if (ticket.status === 'open') {
    actions.push({
      key: 'start',
      label: 'Atender',
      run: () => mutate({ kind: 'start' }),
    })
  }
  if (ticket.status === 'in_progress') {
    actions.push({
      key: 'resolve',
      label: 'Resolver',
      run: () => openDialog('resolve'),
    })
    actions.push({
      key: 'pause',
      label: 'Pausar',
      run: () => openDialog('pause'),
    })
  }
  if (ticket.status === 'paused') {
    actions.push({
      key: 'resolve',
      label: 'Resolver',
      run: () => openDialog('resolve'),
    })
    actions.push({
      key: 'resume',
      label: 'Reanudar',
      run: () => mutate({ kind: 'resume' }),
    })
  }
  if (['open', 'in_progress', 'paused'].includes(ticket.status)) {
    actions.push({
      key: 'reject',
      label: 'Rechazar',
      destructive: true,
      run: () => openDialog('reject'),
    })
  }
  return actions
}

function buildActions(input: {
  ticket: TicketDetail
  canAttend: boolean
  canCancel: boolean
  mutate: (action: TicketAction) => void
  openDialog: (dialog: DialogKind) => void
  openCancel: () => void
}): MobileAction[] {
  const { ticket, canAttend, canCancel, mutate, openDialog, openCancel } = input
  const actions = canAttend ? attendActions({ ticket, mutate, openDialog }) : []
  if (canCancel) {
    actions.push({
      key: 'cancel',
      label: 'Cancelar tiquet',
      destructive: true,
      run: openCancel,
    })
  }
  return actions
}

function ActionMenuButton({
  actions,
  disabled,
}: {
  actions: MobileAction[]
  disabled: boolean
}) {
  if (actions.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="min-h-12 gap-1"
          aria-label="Más acciones"
          disabled={disabled}
        >
          <EllipsisIcon aria-hidden="true" />
          Más
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="w-56">
        {actions.map((action, index) => (
          <Fragment key={action.key}>
            {index > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem
              className={action.destructive ? 'text-destructive' : undefined}
              onSelect={action.run}
            >
              {action.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function MobileActionsView({
  primary,
  secondary,
  pending,
}: {
  primary: MobileAction | undefined
  secondary: MobileAction[]
  pending: boolean
}) {
  return (
    <MobileActionBar>
      <div className="flex items-center gap-2">
        {primary ? (
          <Button
            type="button"
            variant={primary.destructive ? 'destructive' : 'default'}
            className="min-h-12 flex-1"
            disabled={pending}
            onClick={primary.run}
          >
            {primary.label}
          </Button>
        ) : null}
        <ActionMenuButton actions={secondary} disabled={pending} />
      </div>
    </MobileActionBar>
  )
}

function MobileTicketDialogs({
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

export function TicketMobileActionBar({ ticket }: { ticket: TicketDetail }) {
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
  const isOwner = ticket.attendingById === user?.id
  const canManageTicket = canAttend && (ticket.status === 'open' || isOwner)
  const canCancel = canCancelTicket(ticket.status, ticket.requesterId, user?.id)
  const actions = buildActions({
    ticket,
    canAttend: canManageTicket,
    canCancel,
    mutate: (action) => mutation.mutate(action),
    openDialog: setDialog,
    openCancel: () => setShowCancel(true),
  })
  if (actions.length === 0) return null
  const [primary, ...secondary] = actions
  const close = () => {
    setDialog(null)
    setShowCancel(false)
    mutation.reset()
  }
  return (
    <>
      <MobileActionsView
        primary={primary}
        secondary={secondary}
        pending={mutation.isPending}
      />
      {mutation.error && !dialog && !showCancel ? (
        <div className="fixed inset-x-4 bottom-24 z-40 lg:hidden">
          <ErrorAlert error={mutation.error} />
        </div>
      ) : null}
      <MobileTicketDialogs
        ticket={ticket}
        dialog={dialog}
        showCancel={showCancel}
        pending={mutation.isPending}
        error={mutation.error}
        onAction={(action) => mutation.mutate(action)}
        onClose={close}
      />
    </>
  )
}
