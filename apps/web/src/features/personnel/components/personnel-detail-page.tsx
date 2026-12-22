import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { fetchSignedDocuments, type SignedDocument } from '@/features/documents'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
  type LocationNode,
} from '@/features/structure'
import { documentKeys, personnelKeys, structureKeys } from '@/lib/query-keys'
import {
  blockPerson,
  fetchPerson,
  fetchPersonMedia,
  reactivatePerson,
  terminatePerson,
  unblockPerson,
} from '../api/personnel-api'
import type { PersonMedia, Personnel } from '../schemas'
import { PersonAccessCard } from './person-access-card'
import {
  DetailDataCard,
  DetailHeader,
  DetailMediaCard,
  DetailScheduleCard,
} from './personnel-detail-sections'
import {
  PersonnelPanelView,
  type PersonnelPanelActionProps,
} from './personnel-panel-view'
import { PersonnelForm } from './personnel-form'
import { PersonnelMobileActions } from './personnel-mobile-actions'
import { TerminateDialog } from './terminate-dialog'

type Action =
  | { kind: 'block' }
  | { kind: 'unblock' }
  | { kind: 'reactivate' }
  | { kind: 'terminate'; mediaAction: 'return' | 'retire' }

function runAction(id: string, action: Action): Promise<Personnel> {
  if (action.kind === 'block') return blockPerson(id)
  if (action.kind === 'unblock') return unblockPerson(id)
  if (action.kind === 'reactivate') return reactivatePerson(id)
  return terminatePerson(id, action.mediaAction)
}

function useDetailData(id: string) {
  const person = useQuery({
    queryKey: personnelKeys.detail(id),
    queryFn: () => fetchPerson(id),
  })
  const media = useQuery({
    queryKey: personnelKeys.media(id),
    queryFn: () => fetchPersonMedia(id),
  })
  const units = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const nodes = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  const documents = useQuery({
    queryKey: documentKeys.person(id),
    queryFn: () => fetchSignedDocuments({ personId: id }),
  })
  return {
    person,
    media,
    units,
    nodes,
    documents,
    error:
      person.error ??
      media.error ??
      units.error ??
      nodes.error ??
      documents.error,
  }
}

type MediaSectionRender = (
  person: Personnel,
  media: PersonMedia[],
  nodes: LocationNode[],
  embedded?: boolean,
) => ReactNode

function useStatusMutation(id: string, onSuccess: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (action: Action) => runAction(id, action),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      toast.success('Estado actualizado')
      onSuccess()
    },
  })
}

function MediaSection({
  person,
  media,
  nodes,
  render,
  embedded = false,
}: {
  person: Personnel
  media: PersonMedia[]
  nodes: LocationNode[]
  render?: MediaSectionRender
  embedded?: boolean
}) {
  if (render) return render(person, media, nodes, embedded)
  return <DetailMediaCard media={media} />
}

type DetailActionProps = PersonnelPanelActionProps

type DetailDialogsProps = {
  person: Personnel
  showForm: boolean
  showTerminate: boolean
  mutation: ReturnType<typeof useStatusMutation>
  onCloseForm: () => void
  onCloseTerminate: () => void
}

function DetailDialogs({
  person,
  showForm,
  showTerminate,
  mutation,
  onCloseForm,
  onCloseTerminate,
}: DetailDialogsProps) {
  return (
    <>
      {showForm ? <PersonnelForm item={person} onClose={onCloseForm} /> : null}
      <TerminateDialog
        open={showTerminate}
        isPending={mutation.isPending}
        error={mutation.error}
        onClose={onCloseTerminate}
        onConfirm={(mediaAction) =>
          mutation.mutate({ kind: 'terminate', mediaAction })
        }
      />
    </>
  )
}

function PageView({
  person,
  media,
  nodes,
  units,
  actionProps,
  mutation,
  showTerminate,
  renderMediaSection,
}: {
  person: Personnel
  media: PersonMedia[]
  nodes: LocationNode[]
  units: Parameters<typeof DetailDataCard>[0]['units']
  actionProps: DetailActionProps
  mutation: ReturnType<typeof useStatusMutation>
  showTerminate: boolean
  renderMediaSection?: MediaSectionRender
}) {
  return (
    <>
      <DetailHeader {...actionProps} />
      <PersonnelMobileActions {...actionProps} />
      {mutation.error && !showTerminate ? (
        <ErrorAlert error={mutation.error} />
      ) : null}
      <DetailDataCard person={person} units={units} nodes={nodes} />
      <PersonAccessCard person={person} />
      <div className="grid gap-4 md:grid-cols-2">
        <DetailScheduleCard person={person} />
        <MediaSection
          person={person}
          media={media}
          nodes={nodes}
          render={renderMediaSection}
        />
      </div>
    </>
  )
}

function PanelBranch({
  person,
  media,
  documents,
  nodes,
  units,
  actionProps,
  onClose,
  renderMediaSection,
}: {
  person: Personnel
  media: PersonMedia[]
  documents: SignedDocument[]
  nodes: LocationNode[]
  units: Parameters<typeof DetailDataCard>[0]['units']
  actionProps: DetailActionProps
  onClose: () => void
  renderMediaSection?: MediaSectionRender
}) {
  return (
    <PersonnelPanelView
      person={person}
      documents={documents}
      mediaSection={
        <MediaSection
          person={person}
          media={media}
          nodes={nodes}
          render={renderMediaSection}
          embedded
        />
      }
      nodes={nodes}
      units={units}
      actionProps={actionProps}
      onClose={onClose}
    />
  )
}

export function PersonnelDetailPage({
  id,
  renderMediaSection,
  panel = false,
  onClose = () => {},
}: {
  id: string
  renderMediaSection?: MediaSectionRender
  panel?: boolean
  onClose?: () => void
}) {
  const [showForm, setShowForm] = useState(false)
  const [showTerminate, setShowTerminate] = useState(false)
  const { person, media, documents, units, nodes, error } = useDetailData(id)
  const mutation = useStatusMutation(id, () => setShowTerminate(false))

  if (error) return <ErrorAlert error={error} />
  if (!person.data) return <LoadingList rows={4} />
  const data = person.data
  const nodeList = nodes.data ?? []
  const unitList = units.data ?? []
  const actionProps = {
    person: data,
    pending: mutation.isPending,
    onEdit: () => setShowForm(true),
    onBlock: () => mutation.mutate({ kind: 'block' }),
    onUnblock: () => mutation.mutate({ kind: 'unblock' }),
    onReactivate: () => mutation.mutate({ kind: 'reactivate' }),
    onTerminate: () => setShowTerminate(true),
  }
  const shared = {
    person: data,
    media: media.data ?? [],
    documents: documents.data ?? [],
    nodes: nodeList,
    units: unitList,
    actionProps,
    renderMediaSection,
  }
  return (
    <>
      {panel ? (
        <PanelBranch {...shared} onClose={onClose} />
      ) : (
        <PageView
          {...shared}
          mutation={mutation}
          showTerminate={showTerminate}
        />
      )}
      <DetailDialogs
        person={data}
        showForm={showForm}
        showTerminate={showTerminate}
        mutation={mutation}
        onCloseForm={() => setShowForm(false)}
        onCloseTerminate={() => setShowTerminate(false)}
      />
    </>
  )
}
