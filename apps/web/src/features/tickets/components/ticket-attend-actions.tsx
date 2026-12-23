import { Button } from '@/components/ui/button'

export type DialogKind = 'pause' | 'reject' | 'resolve' | null

export type TicketAction =
  | { kind: 'start' }
  | { kind: 'resume' }
  | { kind: 'pause'; reason: string }
  | { kind: 'reject'; reason: string }
  | { kind: 'cancel' }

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

export { AttendActions }
