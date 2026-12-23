import { useQuery } from '@tanstack/react-query'
import { CreditCard, Plus } from 'lucide-react'
import type { ReactNode } from 'react'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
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
import { fetchSignedDocuments, type SignedDocument } from '@/features/documents'
import type { PersonMedia, Personnel } from '@/features/personnel'
import type { LocationNode } from '@/features/structure'
import { documentKeys } from '@/lib/query-keys'
import { MediaDialog } from './media-dialog'
import { ReplaceMediaDialog } from './replace-media-dialog'
import { ResponsivaDialog } from './responsiva-dialog'
import { ResponsivaViewDialog } from './responsiva-view-dialog'
import { usePersonMediaActions } from './person-media-actions'
import { PersonMediaItem } from './person-media-row'
import { usePersonMediaReplace } from './use-person-media-replace'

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

function MediaList({
  person,
  media,
  documents,
  nodeNames,
  canManage,
  onResponsiva,
  onViewResponsiva,
  onProgram,
  onDeliver,
  onReturn,
  onReplace,
}: {
  person: Personnel
  media: PersonMedia[]
  documents: SignedDocument[]
  nodeNames: Map<string, string>
  canManage: boolean
  onResponsiva: (assignmentId: string) => void
  onViewResponsiva: (document: SignedDocument) => void
  onProgram: (assignmentId: string) => void
  onDeliver: (assignmentId: string) => void
  onReturn: (assignmentId: string) => void
  onReplace?: (item: PersonMedia) => void
}) {
  if (media.length === 0) {
    return (
      <EmptyState
        icon={CreditCard}
        title="Sin medios asignados"
        description={
          person.administrativeStatus !== 'active'
            ? 'La persona debe estar activa para recibir medios.'
            : 'Asigna un medio para comenzar.'
        }
      />
    )
  }
  return (
    <div className="flex flex-col gap-3 text-sm">
      {media.map((item) => (
        <PersonMediaItem
          key={item.id}
          item={item}
          document={documents.find(
            (document) => document.assignmentId === item.assignmentId,
          )}
          nodeNames={nodeNames}
          canManage={canManage}
          onResponsiva={() => onResponsiva(item.assignmentId)}
          onViewResponsiva={onViewResponsiva}
          onProgram={() => onProgram(item.assignmentId)}
          onDeliver={() => onDeliver(item.assignmentId)}
          onReturn={() => onReturn(item.assignmentId)}
          onReplace={onReplace ? () => onReplace(item) : undefined}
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
  documents,
  nodes,
  canManage,
  embedded,
  onAssign,
  onResponsiva,
  onViewResponsiva,
  onProgram,
  onDeliver,
  onReturn,
  onReplace,
}: {
  person: Personnel
  media: PersonMedia[]
  documents: SignedDocument[]
  nodes: LocationNode[]
  canManage: boolean
  embedded: boolean
  onAssign: () => void
  onResponsiva: (assignmentId: string) => void
  onViewResponsiva: (document: SignedDocument) => void
  onProgram: (assignmentId: string) => void
  onDeliver: (assignmentId: string) => void
  onReturn: (assignmentId: string) => void
  onReplace?: (item: PersonMedia) => void
}) {
  const canAssign = canManage && person.administrativeStatus === 'active'
  const nodeNames = new Map(nodes.map((node) => [node.id, node.name]))
  const list = (
    <MediaList
      person={person}
      media={media}
      documents={documents}
      nodeNames={nodeNames}
      canManage={canManage}
      onResponsiva={onResponsiva}
      onViewResponsiva={onViewResponsiva}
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
      {actions.viewDocument ? (
        <ResponsivaViewDialog
          key={actions.viewDocument.id}
          signedDocument={actions.viewDocument}
          onClose={() => actions.setViewDocument(null)}
        />
      ) : null}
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
  const canReplace = auth.can('media.manage') || auth.can('tickets.create')
  const replace = usePersonMediaReplace(person, canReplace)
  const actions = usePersonMediaActions()
  const canDocuments = auth.can('responsives.view')
  const documentsQuery = useQuery({
    queryKey: documentKeys.person(person.id),
    queryFn: () => fetchSignedDocuments({ personId: person.id }),
    enabled: canDocuments,
  })
  const documents = documentsQuery.data ?? []
  return (
    <>
      <PersonMediaCard
        person={person}
        media={media}
        documents={documents}
        nodes={nodes}
        canManage={canManage}
        embedded={embedded}
        onAssign={() => actions.setShowAssign(true)}
        onResponsiva={actions.setResponsivaId}
        onViewResponsiva={actions.setViewDocument}
        onProgram={(id) => actions.programMutation.mutate(id)}
        onDeliver={(id) => actions.deliverMutation.mutate(id)}
        onReturn={actions.setReturnId}
        onReplace={replace.onReplace}
      />
      <PersonMediaDialogs person={person} actions={actions} />
      {replace.replaceMedia ? (
        <ReplaceMediaDialog
          personId={person.id}
          personName={`${person.firstName} ${person.lastName}`}
          media={replace.replaceMedia}
          onClose={replace.closeReplace}
        />
      ) : null}
    </>
  )
}
