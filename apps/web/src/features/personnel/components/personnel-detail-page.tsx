import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { useAuth } from '@/features/auth'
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
import {
  PersonnelPanelView,
  type PersonnelPanelActionProps,
} from './personnel-panel-view'
import { PersonnelForm } from './personnel-form'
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
  units: Parameters<typeof PersonnelPanelView>[0]['units']
  actionProps: PersonnelPanelActionProps
  onClose: () => void
  renderMediaSection: MediaSectionRender
}) {
  return (
    <PersonnelPanelView
      person={person}
      documents={documents}
      mediaSection={renderMediaSection(person, media, nodes)}
      nodes={nodes}
      units={units}
      actionProps={actionProps}
      onClose={onClose}
    />
  )
}

type ReplaceMediaDialogRender = (input: {
  person: Personnel
  media: PersonMedia[]
  onClose: () => void
}) => ReactNode

function usePersonReplaceAction(
  person: Personnel | undefined,
  media: PersonMedia[],
) {
  const auth = useAuth()
  const navigate = useNavigate()
  const [showReplace, setShowReplace] = useState(false)
  const canManageMedia = auth.can('media.manage')
  const canCreateTicket = auth.can('tickets.create')
  const canReplace =
    Boolean(person) &&
    person?.administrativeStatus === 'active' &&
    media.length > 0 &&
    (canManageMedia || canCreateTicket)
  const open = () => {
    if (!person) return
    if (canManageMedia) {
      setShowReplace(true)
      return
    }
    void navigate({
      to: '/tiquetes',
      search: {
        page: 1,
        status: '',
        type: '',
        create: 'replacement',
        targetMediaId: '',
        targetPersonId: person.id,
      },
    })
  }
  return {
    showReplace,
    canManageMedia,
    closeReplace: () => setShowReplace(false),
    onReplace: canReplace ? open : undefined,
  }
}

export function PersonnelDetailPage({
  id,
  renderMediaSection,
  renderReplaceDialog,
  onClose,
}: {
  id: string
  renderMediaSection: MediaSectionRender
  renderReplaceDialog: ReplaceMediaDialogRender
  onClose: () => void
}) {
  const [showForm, setShowForm] = useState(false)
  const [showTerminate, setShowTerminate] = useState(false)
  const { person, media, documents, units, nodes, error } = useDetailData(id)
  const mutation = useStatusMutation(id, () => setShowTerminate(false))
  const mediaList = media.data ?? []
  const replace = usePersonReplaceAction(person.data, mediaList)

  if (error) return <ErrorAlert error={error} />
  if (!person.data) return <LoadingList rows={4} />
  const data = person.data
  const actionProps = {
    person: data,
    pending: mutation.isPending,
    onEdit: () => setShowForm(true),
    onBlock: () => mutation.mutate({ kind: 'block' }),
    onUnblock: () => mutation.mutate({ kind: 'unblock' }),
    onReactivate: () => mutation.mutate({ kind: 'reactivate' }),
    onTerminate: () => setShowTerminate(true),
    onReplace: replace.onReplace,
  }
  return (
    <>
      <PanelBranch
        person={data}
        media={mediaList}
        documents={documents.data ?? []}
        nodes={nodes.data ?? []}
        units={units.data ?? []}
        actionProps={actionProps}
        onClose={onClose}
        renderMediaSection={renderMediaSection}
      />
      <DetailDialogs
        person={data}
        showForm={showForm}
        showTerminate={showTerminate}
        mutation={mutation}
        onCloseForm={() => setShowForm(false)}
        onCloseTerminate={() => setShowTerminate(false)}
      />
      {replace.showReplace && replace.canManageMedia
        ? renderReplaceDialog({
            person: data,
            media: mediaList,
            onClose: replace.closeReplace,
          })
        : null}
    </>
  )
}
