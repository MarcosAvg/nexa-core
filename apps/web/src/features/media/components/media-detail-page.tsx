import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { fetchSignedDocuments, type SignedDocument } from '@/features/documents'
import { useAuth } from '@/features/auth'
import { fetchLocationNodes, type LocationNode } from '@/features/structure'
import { documentKeys, mediaKeys, structureKeys } from '@/lib/query-keys'
import {
  fetchMedia,
  fetchMediaAssignments,
  fetchMediaTypes,
  retireMedia,
  returnAssignment,
} from '../api/media-api'
import type { AssignmentHistory, Media, MediaType } from '../schemas'
import { AssignDialog } from './assign-dialog'
import {
  AssignmentsTable,
  DocumentsList,
  MediaDetailHeader,
  MediaInfoCard,
} from './media-detail-sections'
import { MediaForm } from './media-form'
import { MediaMobileActions } from './media-mobile-actions'
import { PermissionsDialog } from './permissions-dialog'
import { ResponsivaDialog } from './responsiva-dialog'

function useMediaDetail(id: string) {
  const canCatalogs = useAuth().can('catalogs.view')
  const media = useQuery({
    queryKey: mediaKeys.detail(id),
    queryFn: () => fetchMedia(id),
  })
  const assignments = useQuery({
    queryKey: mediaKeys.assignments(id),
    queryFn: () => fetchMediaAssignments(id),
  })
  const documents = useQuery({
    queryKey: documentKeys.signed(id),
    queryFn: () => fetchSignedDocuments({ mediaId: id }),
  })
  const nodes = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  const types = useQuery({
    queryKey: mediaKeys.types,
    queryFn: fetchMediaTypes,
    enabled: canCatalogs,
  })
  return {
    media,
    assignments,
    documents,
    nodes: nodes.data ?? [],
    types: types.data ?? [],
    error: media.error ?? assignments.error ?? documents.error ?? nodes.error,
  }
}

function useMediaActions(id: string) {
  const queryClient = useQueryClient()
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['media'] })
    await queryClient.invalidateQueries({ queryKey: ['personnel'] })
  }
  const returnMutation = useMutation({
    mutationFn: (assignmentId: string) => returnAssignment(assignmentId),
    onSuccess: async () => {
      await invalidate()
      toast.success('Medio devuelto')
    },
  })
  const retireMutation = useMutation({
    mutationFn: () => retireMedia(id),
    onSuccess: async () => {
      await invalidate()
      toast.success('Medio dado de baja')
    },
  })
  return { returnMutation, retireMutation }
}

function useDetailDialogs() {
  const [showForm, setShowForm] = useState(false)
  const [showPermissions, setShowPermissions] = useState(false)
  const [showAssign, setShowAssign] = useState(false)
  const [showResponsiva, setShowResponsiva] = useState(false)
  const [showRetire, setShowRetire] = useState(false)
  return {
    showForm,
    setShowForm,
    showPermissions,
    setShowPermissions,
    showAssign,
    setShowAssign,
    showResponsiva,
    setShowResponsiva,
    showRetire,
    setShowRetire,
  }
}

type OverlaysProps = {
  media: Media
  nodes: LocationNode[]
  types: MediaType[]
  activeAssignment: AssignmentHistory | null
  dialogs: ReturnType<typeof useDetailDialogs>
  actions: ReturnType<typeof useMediaActions>
}

function MediaDetailOverlays({
  media,
  nodes,
  types,
  activeAssignment,
  dialogs,
  actions,
}: OverlaysProps) {
  return (
    <>
      {dialogs.showForm && types.length > 0 ? (
        <MediaForm
          item={media}
          types={types}
          nodes={nodes}
          onClose={() => dialogs.setShowForm(false)}
        />
      ) : null}
      {dialogs.showPermissions ? (
        <PermissionsDialog
          media={media}
          nodes={nodes}
          onClose={() => dialogs.setShowPermissions(false)}
        />
      ) : null}
      <AssignDialog
        open={dialogs.showAssign}
        mediaId={media.id}
        onClose={() => dialogs.setShowAssign(false)}
      />
      <ResponsivaDialog
        open={dialogs.showResponsiva}
        assignmentId={activeAssignment?.id ?? null}
        onClose={() => dialogs.setShowResponsiva(false)}
      />
      <ConfirmDialog
        open={dialogs.showRetire}
        title="Dar de baja el medio"
        message="El medio pasará a baja definitiva y no podrá reasignarse."
        confirmLabel="Dar de baja"
        isPending={actions.retireMutation.isPending}
        error={actions.retireMutation.error}
        onConfirm={() => actions.retireMutation.mutate()}
        onClose={() => dialogs.setShowRetire(false)}
      />
    </>
  )
}

type ViewProps = {
  media: Media
  assignments: AssignmentHistory[]
  documents: SignedDocument[]
  nodes: LocationNode[]
  types: MediaType[]
  canManage: boolean
}

function MediaDetailView(props: ViewProps) {
  const { media, assignments, documents, nodes, types, canManage } = props
  const activeAssignment =
    assignments.find((item) => item.endedAt === null) ?? null
  const actions = useMediaActions(media.id)
  const dialogs = useDetailDialogs()
  const pending =
    actions.returnMutation.isPending || actions.retireMutation.isPending
  return (
    <>
      <MediaDetailHeader
        media={media}
        activeAssignment={activeAssignment}
        canManage={canManage}
        pending={pending}
        onEdit={() => dialogs.setShowForm(true)}
        onPermissions={() => dialogs.setShowPermissions(true)}
        onAssign={() => dialogs.setShowAssign(true)}
        onResponsiva={() => dialogs.setShowResponsiva(true)}
        onReturn={() =>
          activeAssignment && actions.returnMutation.mutate(activeAssignment.id)
        }
        onRetire={() => dialogs.setShowRetire(true)}
      />
      <MediaMobileActions
        media={media}
        activeAssignment={activeAssignment}
        canManage={canManage}
        pending={pending}
        onEdit={() => dialogs.setShowForm(true)}
        onPermissions={() => dialogs.setShowPermissions(true)}
        onAssign={() => dialogs.setShowAssign(true)}
        onResponsiva={() => dialogs.setShowResponsiva(true)}
        onReturn={() =>
          activeAssignment && actions.returnMutation.mutate(activeAssignment.id)
        }
        onRetire={() => dialogs.setShowRetire(true)}
      />
      {actions.returnMutation.error && !dialogs.showRetire ? (
        <ErrorAlert error={actions.returnMutation.error} />
      ) : null}
      <MediaInfoCard media={media} nodes={nodes} />
      <AssignmentsTable items={assignments} />
      <DocumentsList documents={documents} />
      <MediaDetailOverlays
        media={media}
        nodes={nodes}
        types={types}
        activeAssignment={activeAssignment}
        dialogs={dialogs}
        actions={actions}
      />
    </>
  )
}

export function MediaDetailPage({ id }: { id: string }) {
  const canManage = useAuth().can('media.manage')
  const data = useMediaDetail(id)
  if (data.error) return <ErrorAlert error={data.error} />
  if (!data.media.data) return <LoadingList rows={4} />
  return (
    <MediaDetailView
      media={data.media.data}
      assignments={data.assignments.data ?? []}
      documents={data.documents.data ?? []}
      nodes={data.nodes}
      types={data.types}
      canManage={canManage}
    />
  )
}
