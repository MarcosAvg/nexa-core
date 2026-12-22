import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { StatusBadge } from '@/components/shared/status-badge'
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
import { returnAssignment } from '../api/media-api'
import { mediaStatusLabels } from '../domain/labels'
import { mediaStatusTone } from '../domain/tone'
import { AssignToPersonDialog } from './assign-to-person-dialog'
import { ResponsivaDialog } from './responsiva-dialog'

function MediaAccess({
  item,
  nodeNames,
}: {
  item: PersonMedia
  nodeNames: Map<string, string>
}) {
  if (item.accessNodeIds.length === 0) {
    return (
      <p className="text-xs text-warning-foreground">
        No otorga accesos con el perfil y tipo actuales.
      </p>
    )
  }
  let label = 'Al entregar habilitará'
  if (item.status === 'delivered') label = 'Accesos efectivos'
  else if (item.status === 'blocked') label = 'Al desbloquear habilitará'
  return (
    <p className="text-xs text-muted-foreground">
      {label}:{' '}
      {item.accessNodeIds
        .map((id) => nodeNames.get(id) ?? 'Ubicación')
        .join(', ')}
    </p>
  )
}

function PersonMediaItem({
  item,
  nodeNames,
  canManage,
  onResponsiva,
  onReturn,
}: {
  item: PersonMedia
  nodeNames: Map<string, string>
  canManage: boolean
  onResponsiva: () => void
  onReturn: () => void
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">
            {item.identifier ?? 'Sin folio'} · {item.mediaTypeName}
          </p>
          <MediaAccess item={item} nodeNames={nodeNames} />
        </div>
        <StatusBadge tone={mediaStatusTone(item.status)}>
          {mediaStatusLabels[item.status] ?? item.status}
        </StatusBadge>
      </div>
      <div className="flex flex-wrap gap-2">
        {canManage && item.deliveredAt === null ? (
          <Button type="button" className="min-h-11" onClick={onResponsiva}>
            Registrar responsiva
          </Button>
        ) : null}
        <Button asChild variant="outline" className="min-h-11">
          <Link to="/medios/$id" params={{ id: item.id }}>
            Ver medio
          </Link>
        </Button>
        {canManage ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            onClick={onReturn}
          >
            Devolver
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function usePersonMediaActions() {
  const queryClient = useQueryClient()
  const [showAssign, setShowAssign] = useState(false)
  const [responsivaId, setResponsivaId] = useState<string | null>(null)
  const [returnId, setReturnId] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (assignmentId: string) => returnAssignment(assignmentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success('Medio devuelto')
      setReturnId(null)
    },
  })
  return {
    showAssign,
    setShowAssign,
    responsivaId,
    setResponsivaId,
    returnId,
    setReturnId,
    mutation,
  }
}

function PersonMediaCard({
  person,
  media,
  nodes,
  canManage,
  onAssign,
  onResponsiva,
  onReturn,
}: {
  person: Personnel
  media: PersonMedia[]
  nodes: LocationNode[]
  canManage: boolean
  onAssign: () => void
  onResponsiva: (assignmentId: string) => void
  onReturn: (assignmentId: string) => void
}) {
  const canAssign = canManage && person.administrativeStatus === 'active'
  const nodeNames = new Map(nodes.map((node) => [node.id, node.name]))
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Medios de la persona</CardTitle>
          <CardDescription>
            Asignación, entrega y devolución sin salir del expediente.
          </CardDescription>
        </div>
        {canAssign ? (
          <Button type="button" className="min-h-11" onClick={onAssign}>
            <Plus aria-hidden="true" />
            Asignar medio
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        {media.length === 0 ? (
          <p className="text-muted-foreground">
            Sin medios asignados.
            {person.administrativeStatus !== 'active'
              ? ' La persona debe estar activa para recibir medios.'
              : ''}
          </p>
        ) : (
          media.map((item) => (
            <PersonMediaItem
              key={item.id}
              item={item}
              nodeNames={nodeNames}
              canManage={canManage}
              onResponsiva={() => onResponsiva(item.assignmentId)}
              onReturn={() => onReturn(item.assignmentId)}
            />
          ))
        )}
      </CardContent>
    </Card>
  )
}

export function PersonMediaPanel({
  person,
  media,
  nodes,
}: {
  person: Personnel
  media: PersonMedia[]
  nodes: LocationNode[]
}) {
  const canManage = useAuth().can('media.manage')
  const {
    showAssign,
    setShowAssign,
    responsivaId,
    setResponsivaId,
    returnId,
    setReturnId,
    mutation,
  } = usePersonMediaActions()
  return (
    <>
      <PersonMediaCard
        person={person}
        media={media}
        nodes={nodes}
        canManage={canManage}
        onAssign={() => setShowAssign(true)}
        onResponsiva={setResponsivaId}
        onReturn={setReturnId}
      />
      {showAssign ? (
        <AssignToPersonDialog
          open
          personId={person.id}
          personName={`${person.firstName} ${person.lastName}`}
          nodes={nodes}
          authorizedAccessNodeIds={person.authorizedAccessNodeIds}
          onClose={() => setShowAssign(false)}
        />
      ) : null}
      <ResponsivaDialog
        open={responsivaId !== null}
        assignmentId={responsivaId}
        onClose={() => setResponsivaId(null)}
      />
      <ConfirmDialog
        open={returnId !== null}
        title="Devolver medio"
        message="El medio se desasigna de la persona y vuelve a disponible."
        confirmLabel="Devolver"
        isPending={mutation.isPending}
        error={mutation.error}
        onConfirm={() => returnId && mutation.mutate(returnId)}
        onClose={() => setReturnId(null)}
      />
    </>
  )
}
