import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { fetchSignedDocuments, type SignedDocument } from '@/features/documents'
import { useAuth } from '@/features/auth'
import { fetchBuildings, type Building } from '@/features/structure'
import { documentKeys, mediaKeys, structureKeys } from '@/lib/query-keys'
import {
  deliverAssignment,
  fetchMedia,
  fetchMediaAssignments,
  fetchMediaTypes,
  programAssignment,
  retireMedia,
  returnAssignment,
} from '../api/media-api'
import type { AssignmentHistory, Media, MediaType } from '../schemas'
import { AssignDialog } from './assign-dialog'
import { MediaDialog } from './media-dialog'
import { MediaPageView, MediaPanelView } from './media-detail-views'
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
  const buildings = useQuery({
    queryKey: structureKeys.buildings,
    queryFn: fetchBuildings,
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
    buildings: buildings.data ?? [],
    types: types.data ?? [],
    error:
      media.error ?? assignments.error ?? documents.error ?? buildings.error,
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
  const programMutation = useMutation({
    mutationFn: (assignmentId: string) => programAssignment(assignmentId),
    onSuccess: async () => {
      await invalidate()
      toast.success('Programación registrada')
    },
  })
  const deliverMutation = useMutation({
    mutationFn: (assignmentId: string) => deliverAssignment(assignmentId),
    onSuccess: async () => {
      await invalidate()
      toast.success('Medio entregado')
    },
  })
  return {
    returnMutation,
    retireMutation,
    programMutation,
    deliverMutation,
  }
}

function useDetailDialogs() {
  const [showForm, setShowForm] = useState(false)
  const [showAssign, setShowAssign] = useState(false)
  const [showResponsiva, setShowResponsiva] = useState(false)
  const [showRetire, setShowRetire] = useState(false)
  return {
    showForm,
    setShowForm,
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
  types: MediaType[]
  activeAssignment: AssignmentHistory | null
  dialogs: ReturnType<typeof useDetailDialogs>
  actions: ReturnType<typeof useMediaActions>
}

function MediaDetailOverlays({
  media,
  types,
  activeAssignment,
  dialogs,
  actions,
}: OverlaysProps) {
  return (
    <>
      {dialogs.showForm && types.length > 0 ? (
        <MediaDialog
          mode="edit"
          item={media}
          types={types}
          onClose={() => dialogs.setShowForm(false)}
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
  buildings: Building[]
  types: MediaType[]
  canManage: boolean
  panel?: boolean
  onClose?: () => void
}

function MediaDetailView(props: ViewProps) {
  const {
    media,
    assignments,
    documents,
    buildings,
    types,
    canManage,
    panel = false,
    onClose,
  } = props
  const activeAssignment =
    assignments.find((item) => item.endedAt === null) ?? null
  const actions = useMediaActions(media.id)
  const dialogs = useDetailDialogs()
  const pending =
    actions.returnMutation.isPending ||
    actions.retireMutation.isPending ||
    actions.programMutation.isPending ||
    actions.deliverMutation.isPending
  const assignmentId = activeAssignment?.id
  const actionProps = {
    media,
    activeAssignment,
    canManage,
    pending,
    onEdit: () => dialogs.setShowForm(true),
    onAssign: () => dialogs.setShowAssign(true),
    onResponsiva: () => dialogs.setShowResponsiva(true),
    onProgram: () =>
      assignmentId && actions.programMutation.mutate(assignmentId),
    onDeliver: () =>
      assignmentId && actions.deliverMutation.mutate(assignmentId),
    onReturn: () => assignmentId && actions.returnMutation.mutate(assignmentId),
    onRetire: () => dialogs.setShowRetire(true),
  }
  const overlays = (
    <MediaDetailOverlays
      media={media}
      types={types}
      activeAssignment={activeAssignment}
      dialogs={dialogs}
      actions={actions}
    />
  )
  const view = {
    media,
    assignments,
    documents,
    buildings,
    actionProps,
    overlays,
    error: actions.returnMutation.error,
  }
  return panel ? (
    <MediaPanelView {...view} onClose={onClose} />
  ) : (
    <MediaPageView {...view} />
  )
}

export function MediaDetailPage({
  id,
  panel = false,
  onClose,
}: {
  id: string
  panel?: boolean
  onClose?: () => void
}) {
  const canManage = useAuth().can('media.manage')
  const data = useMediaDetail(id)
  if (data.error) return <ErrorAlert error={data.error} />
  if (!data.media.data) return <LoadingList rows={4} />
  return (
    <MediaDetailView
      media={data.media.data}
      assignments={data.assignments.data ?? []}
      documents={data.documents.data ?? []}
      buildings={data.buildings}
      types={data.types}
      canManage={canManage}
      panel={panel}
      onClose={onClose}
    />
  )
}
