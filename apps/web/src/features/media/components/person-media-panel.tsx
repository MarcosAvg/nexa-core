import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { PanelSection } from '@/components/shared/panel-kit'
import { Button } from '@/components/ui/button'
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
import { AssignToPersonDialog } from './assign-to-person-dialog'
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
    <Button type="button" size="sm" className="min-h-9" onClick={onAssign}>
      <Plus aria-hidden="true" />
      Asignar medio
    </Button>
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
}: {
  person: Personnel
  media: PersonMedia[]
  nodeNames: Map<string, string>
  canManage: boolean
  onResponsiva: (assignmentId: string) => void
  onProgram: (assignmentId: string) => void
  onDeliver: (assignmentId: string) => void
  onReturn: (assignmentId: string) => void
}) {
  if (media.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
        Sin medios asignados.
        {person.administrativeStatus !== 'active'
          ? ' La persona debe estar activa para recibir medios.'
          : ''}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2 text-sm">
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
        />
      ))}
    </div>
  )
}

function PersonMediaCardShell({
  embedded,
  canAssign,
  onAssign,
  children,
}: {
  embedded: boolean
  canAssign: boolean
  onAssign: () => void
  children: ReactNode
}) {
  if (embedded) {
    return (
      <PanelSection
        title="Medios"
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
          <CardTitle>Medios de la persona</CardTitle>
          <CardDescription>
            Asignación, entrega y devolución sin salir del expediente.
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
    />
  )
  return (
    <PersonMediaCardShell
      embedded={embedded}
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
        <AssignToPersonDialog
          personId={person.id}
          personName={`${person.firstName} ${person.lastName}`}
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
        title="Devolver medio"
        message="El medio se desasigna de la persona y vuelve a disponible."
        confirmLabel="Devolver"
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
  const canManage = useAuth().can('media.manage')
  const actions = usePersonMediaActions()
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
      />
      <PersonMediaDialogs person={person} actions={actions} />
    </>
  )
}
