import { useQuery } from '@tanstack/react-query'
import { CreditCard } from 'lucide-react'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import {
  useConfirmAction,
  type ConfirmRequest,
} from '@/components/shared/use-confirm-action'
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
import { PersonMediaCardShell } from './person-media-card-shell'
import { RequestMediaDialog } from './request-media-dialog'
import { usePersonMediaReplace } from './use-person-media-replace'

function emptyMediaDescription(person: Personnel) {
  if (person.administrativeStatus !== 'active') {
    return 'La persona debe estar activa para recibir medios.'
  }
  if (person.floorAccess.length === 0) {
    return 'Primero solicita una modificación para agregar accesos autorizados; al resolverla se podrá asignar el medio.'
  }
  return 'Asigna o solicita un medio para comenzar.'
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
  onResponsiva: (assignmentId: string, mediaTypeId: string) => void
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
        description={emptyMediaDescription(person)}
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
          onResponsiva={() => onResponsiva(item.assignmentId, item.mediaTypeId)}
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

function PersonMediaCard({
  person,
  media,
  documents,
  nodes,
  canManage,
  canRequest,
  embedded,
  onAssign,
  onRequest,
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
  canRequest: boolean
  embedded: boolean
  onAssign: () => void
  onRequest: () => void
  onResponsiva: (assignmentId: string, mediaTypeId: string) => void
  onViewResponsiva: (document: SignedDocument) => void
  onProgram: (assignmentId: string) => void
  onDeliver: (assignmentId: string) => void
  onReturn: (assignmentId: string) => void
  onReplace?: (item: PersonMedia) => void
}) {
  const active = person.administrativeStatus === 'active'
  return (
    <PersonMediaCardShell
      embedded={embedded}
      count={media.length}
      canAssign={canManage && active}
      onAssign={onAssign}
      canRequest={canRequest && active}
      onRequest={onRequest}
    >
      <MediaList
        person={person}
        media={media}
        documents={documents}
        nodeNames={new Map(nodes.map((node) => [node.id, node.name]))}
        canManage={canManage}
        onResponsiva={onResponsiva}
        onViewResponsiva={onViewResponsiva}
        onProgram={onProgram}
        onDeliver={onDeliver}
        onReturn={onReturn}
        onReplace={onReplace}
      />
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
      {actions.showRequest ? (
        <RequestMediaDialog
          person={person}
          onClose={() => actions.setShowRequest(false)}
        />
      ) : null}
      <ResponsivaDialog
        open={actions.responsiva !== null}
        assignmentId={actions.responsiva?.assignmentId ?? null}
        mediaTypeId={actions.responsiva?.mediaTypeId ?? null}
        onClose={() => actions.setResponsiva(null)}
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

function programRequest(onConfirm: () => void): ConfirmRequest {
  return {
    title: 'Programar medio',
    message: 'Se registrará la programación del medio seleccionado.',
    confirmLabel: 'Programar',
    tone: 'default',
    onConfirm,
  }
}

function deliverRequest(onConfirm: () => void): ConfirmRequest {
  return {
    title: 'Entregar medio',
    message: 'Se marcará el medio seleccionado como entregado.',
    confirmLabel: 'Entregar',
    tone: 'success',
    details: (
      <p className="text-xs text-muted-foreground">
        La persona podrá usar el medio según sus accesos autorizados.
      </p>
    ),
    onConfirm,
  }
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
  const canRequest = !canManage && auth.can('tickets.create')
  const canReplace = auth.can('media.manage') || auth.can('tickets.create')
  const replace = usePersonMediaReplace(person, canReplace)
  const actions = usePersonMediaActions()
  const documentsQuery = useQuery({
    queryKey: documentKeys.person(person.id),
    queryFn: () => fetchSignedDocuments({ personId: person.id }),
    enabled: auth.can('responsives.view'),
  })
  const confirm = useConfirmAction()
  const documents = documentsQuery.data ?? []
  return (
    <>
      <PersonMediaCard
        person={person}
        media={media}
        documents={documents}
        nodes={nodes}
        canManage={canManage}
        canRequest={canRequest && person.floorAccess.length > 0}
        embedded={embedded}
        onAssign={() => actions.setShowAssign(true)}
        onRequest={() => actions.setShowRequest(true)}
        onResponsiva={actions.openResponsiva}
        onViewResponsiva={actions.setViewDocument}
        onProgram={(id) =>
          confirm.ask(programRequest(() => actions.programMutation.mutate(id)))
        }
        onDeliver={(id) =>
          confirm.ask(deliverRequest(() => actions.deliverMutation.mutate(id)))
        }
        onReturn={actions.setReturnId}
        onReplace={replace.onReplace}
      />
      <PersonMediaDialogs person={person} actions={actions} />
      {confirm.dialog}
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
