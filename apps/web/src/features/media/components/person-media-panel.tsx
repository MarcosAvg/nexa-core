import { useNavigate } from '@tanstack/react-router'
import { CreditCard, Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { PanelSection } from '@/components/shared/panel-kit'
import { IconButton } from '@/components/ui/icon-button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import type { PersonMedia, Personnel } from '@/features/personnel'
import type { LocationNode } from '@/features/structure'
import { MediaDialog } from './media-dialog'
import { ResponsivaDialog } from './responsiva-dialog'
import { usePersonMediaActions } from './person-media-actions'
import { PersonMediaItem } from './person-media-row'

function AssignButton({
  canAssign,
  onAssign,
}: {
  canAssign: boolean
  onAssign: () => void
}) {
  if (!canAssign) return null
  return (
    <IconButton
      label="Asignar medio"
      icon={<Plus aria-hidden="true" />}
      tone="primary"
      size="sm"
      onClick={onAssign}
    />
  )
}

function EmptyMedia({ person }: { person: Personnel }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-background/50 p-5 text-center">
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <CreditCard aria-hidden="true" className="size-5" />
      </span>
      <p className="text-sm font-medium">Sin medios asignados</p>
      <p className="text-xs text-muted-foreground">
        {person.administrativeStatus !== 'active'
          ? 'La persona debe estar activa para recibir medios.'
          : 'Asigna un medio para comenzar.'}
      </p>
    </div>
  )
}

function MediaList({
  person,
  media,
  nodeNames,
  canManage,
  onResponsiva,
  onProgram,
  onDeliver,
  onReturn,
  onReplace,
}: {
  person: Personnel
  media: PersonMedia[]
  nodeNames: Map<string, string>
  canManage: boolean
  onResponsiva: (assignmentId: string) => void
  onProgram: (assignmentId: string) => void
  onDeliver: (assignmentId: string) => void
  onReturn: (assignmentId: string) => void
  onReplace?: (mediaId: string) => void
}) {
  if (media.length === 0) {
    return <EmptyMedia person={person} />
  }
  return (
    <div className="flex flex-col gap-3 text-sm">
      {media.map((item) => (
        <PersonMediaItem
          key={item.id}
          item={item}
          nodeNames={nodeNames}
          canManage={canManage}
          onResponsiva={() => onResponsiva(item.assignmentId)}
          onProgram={() => onProgram(item.assignmentId)}
          onDeliver={() => onDeliver(item.assignmentId)}
          onReturn={() => onReturn(item.assignmentId)}
          onReplace={onReplace ? () => onReplace(item.id) : undefined}
        />
      ))}
    </div>
  )
}

function PersonMediaCardShell({
  embedded,
  count,
  canAssign,
  onAssign,
  children,
}: {
  embedded: boolean
  count: number
  canAssign: boolean
  onAssign: () => void
  children: ReactNode
}) {
  const title = `Medios asignados${count > 0 ? ` (${count})` : ''}`
  if (embedded) {
    return (
      <PanelSection
        title={title}
        framed={false}
        action={<AssignButton canAssign={canAssign} onAssign={onAssign} />}
      >
        {children}
      </PanelSection>
    )
  }
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>
            Programación, responsiva, entrega y devolución del medio.
          </CardDescription>
        </div>
        <AssignButton canAssign={canAssign} onAssign={onAssign} />
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function PersonMediaCard({
  person,
  media,
  nodes,
  canManage,
  embedded,
  onAssign,
  onResponsiva,
  onProgram,
  onDeliver,
  onReturn,
  onReplace,
}: {
  person: Personnel
  media: PersonMedia[]
  nodes: LocationNode[]
  canManage: boolean
  embedded: boolean
  onAssign: () => void
  onResponsiva: (assignmentId: string) => void
  onProgram: (assignmentId: string) => void
  onDeliver: (assignmentId: string) => void
  onReturn: (assignmentId: string) => void
  onReplace?: (mediaId: string) => void
}) {
  const canAssign = canManage && person.administrativeStatus === 'active'
  const nodeNames = new Map(nodes.map((node) => [node.id, node.name]))
  const list = (
    <MediaList
      person={person}
      media={media}
      nodeNames={nodeNames}
      canManage={canManage}
      onResponsiva={onResponsiva}
      onProgram={onProgram}
      onDeliver={onDeliver}
      onReturn={onReturn}
      onReplace={onReplace}
    />
  )
  return (
    <PersonMediaCardShell
      embedded={embedded}
      count={media.length}
      canAssign={canAssign}
      onAssign={onAssign}
    >
      {list}
    </PersonMediaCardShell>
  )
}

function PersonMediaDialogs({
  person,
  actions,
}: {
  person: Personnel
  actions: ReturnType<typeof usePersonMediaActions>
}) {
  return (
    <>
      {actions.showAssign ? (
        <MediaDialog
          mode="assign"
          person={person}
          onClose={() => actions.setShowAssign(false)}
        />
      ) : null}
      <ResponsivaDialog
        open={actions.responsivaId !== null}
        assignmentId={actions.responsivaId}
        onClose={() => actions.setResponsivaId(null)}
      />
      <ConfirmDialog
        open={actions.returnId !== null}
        title="Desvincular medio"
        message="El medio se desasigna de la persona y vuelve a disponible."
        confirmLabel="Desvincular"
        isPending={actions.mutation.isPending}
        error={actions.mutation.error}
        onConfirm={() =>
          actions.returnId && actions.mutation.mutate(actions.returnId)
        }
        onClose={() => actions.setReturnId(null)}
      />
    </>
  )
}

export function PersonMediaPanel({
  person,
  media,
  nodes,
  embedded = false,
}: {
  person: Personnel
  media: PersonMedia[]
  nodes: LocationNode[]
  embedded?: boolean
}) {
  const auth = useAuth()
  const canManage = auth.can('media.manage')
  const canReplace = auth.can('tickets.create')
  const navigate = useNavigate()
  const actions = usePersonMediaActions()
  const onReplace = canReplace
    ? (mediaId: string) => {
        void navigate({
          to: '/tiquetes',
          search: {
            page: 1,
            status: '',
            type: '',
            create: 'replacement',
            targetMediaId: mediaId,
          },
        })
      }
    : undefined
  return (
    <>
      <PersonMediaCard
        person={person}
        media={media}
        nodes={nodes}
        canManage={canManage}
        embedded={embedded}
        onAssign={() => actions.setShowAssign(true)}
        onResponsiva={actions.setResponsivaId}
        onProgram={(id) => actions.programMutation.mutate(id)}
        onDeliver={(id) => actions.deliverMutation.mutate(id)}
        onReturn={actions.setReturnId}
        onReplace={onReplace}
      />
      <PersonMediaDialogs person={person} actions={actions} />
    </>
  )
}
