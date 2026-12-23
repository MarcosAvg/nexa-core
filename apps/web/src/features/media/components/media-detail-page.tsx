import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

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
  returnAssignment,
} from '../api/media-api'
import type { AssignmentHistory, Media, MediaType } from '../schemas'
import { AssignDialog } from './assign-dialog'
import { FailureReportDialog } from './failure-report-dialog'
import { MediaDialog } from './media-dialog'
import { MediaPanelView } from './media-detail-views'
import { ReplaceMediaDialog } from './replace-media-dialog'
import { ResponsivaDialog } from './responsiva-dialog'
import { useMediaReplaceAction } from './use-media-replace-action'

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

function useMediaActions() {
  const queryClient = useQueryClient()
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['media'] })
    await queryClient.invalidateQueries({ queryKey: ['personnel'] })
  }
  const returnMutation = useMutation({
    mutationFn: (assignmentId: string) => returnAssignment(assignmentId),
    onSuccess: async () => {
      await invalidate()
      toast.success('Medio desvinculado')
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
    programMutation,
    deliverMutation,
  }
}

function useDetailDialogs() {
  const [showForm, setShowForm] = useState(false)
  const [showAssign, setShowAssign] = useState(false)
  const [showResponsiva, setShowResponsiva] = useState(false)
  const [showFailure, setShowFailure] = useState(false)
  return {
    showForm,
    setShowForm,
    showAssign,
    setShowAssign,
    showResponsiva,
    setShowResponsiva,
    showFailure,
    setShowFailure,
  }
}

type OverlaysProps = {
  media: Media
  types: MediaType[]
  activeAssignment: AssignmentHistory | null
  dialogs: ReturnType<typeof useDetailDialogs>
}

function MediaDetailOverlays({
  media,
  types,
  activeAssignment,
  dialogs,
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
      {dialogs.showFailure ? (
        <FailureReportDialog
          mediaId={media.id}
          mediaLabel={`${media.identifier ?? 'Sin folio'} · ${media.mediaTypeName}`}
          onClose={() => dialogs.setShowFailure(false)}
        />
      ) : null}
    </>
  )
}

function isMediaPending(actions: ReturnType<typeof useMediaActions>) {
  return (
    actions.returnMutation.isPending ||
    actions.programMutation.isPending ||
    actions.deliverMutation.isPending
  )
}

function detailActionProps(input: {
  media: Media
  activeAssignment: AssignmentHistory | null
  canManage: boolean
  canReport: boolean
  pending: boolean
  dialogs: ReturnType<typeof useDetailDialogs>
  actions: ReturnType<typeof useMediaActions>
  onReplace?: () => void
}) {
  const {
    media,
    activeAssignment,
    canManage,
    canReport,
    pending,
    dialogs,
    actions,
  } = input
  const assignmentId = activeAssignment?.id
  return {
    media,
    activeAssignment,
    canManage,
    canReport,
    pending,
    onEdit: () => dialogs.setShowForm(true),
    onAssign: () => dialogs.setShowAssign(true),
    onResponsiva: () => dialogs.setShowResponsiva(true),
    onProgram: () =>
      assignmentId && actions.programMutation.mutate(assignmentId),
    onDeliver: () =>
      assignmentId && actions.deliverMutation.mutate(assignmentId),
    onReturn: () => assignmentId && actions.returnMutation.mutate(assignmentId),
    onReplace: input.onReplace,
    onReportFailure: () => dialogs.setShowFailure(true),
  }
}

type ViewProps = {
  media: Media
  assignments: AssignmentHistory[]
  documents: SignedDocument[]
  buildings: Building[]
  types: MediaType[]
  canManage: boolean
  canReplace: boolean
  canReport: boolean
  onClose: () => void
}

function MediaDetailView(props: ViewProps) {
  const {
    media,
    assignments,
    documents,
    buildings,
    types,
    canManage,
    canReplace,
    canReport,
    onClose,
  } = props
  const activeAssignment =
    assignments.find((item) => item.endedAt === null) ?? null
  const actions = useMediaActions()
  const dialogs = useDetailDialogs()
  const replace = useMediaReplaceAction(activeAssignment, canReplace)
  const actionProps = detailActionProps({
    media,
    activeAssignment,
    canManage,
    canReport,
    pending: isMediaPending(actions),
    dialogs,
    actions,
    onReplace: replace.onReplace,
  })
  const overlays = (
    <>
      <MediaDetailOverlays
        media={media}
        types={types}
        activeAssignment={activeAssignment}
        dialogs={dialogs}
      />
      {replace.showReplace && activeAssignment ? (
        <ReplaceMediaDialog
          personId={activeAssignment.personId}
          personName={activeAssignment.personName}
          media={media}
          onClose={replace.closeReplace}
        />
      ) : null}
    </>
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
  return <MediaPanelView {...view} onClose={onClose} />
}

export function MediaDetailPage({
  id,
  onClose,
}: {
  id: string
  onClose: () => void
}) {
  const auth = useAuth()
  const canManage = auth.can('media.manage')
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
      canReplace={canManage || auth.can('tickets.create')}
      canReport={auth.can('tickets.create') || canManage}
      onClose={onClose}
    />
  )
}
