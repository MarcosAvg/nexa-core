import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { useAuth } from '@/features/auth'
import { notifyTicketCreated } from '@/lib/ticket-notice'
import { fetchSignedDocuments, type SignedDocument } from '@/features/documents'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
  type LocationNode,
} from '@/features/structure'
import type { ActionOutcome } from '@/lib/action-result'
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

async function runAction(
  id: string,
  action: Action,
): Promise<ActionOutcome<Personnel>> {
  if (action.kind === 'block') return blockPerson(id)
  if (action.kind === 'terminate') {
    return terminatePerson(id, action.mediaAction)
  }
  if (action.kind === 'unblock') {
    return { kind: 'direct', data: await unblockPerson(id) }
  }
  return { kind: 'direct', data: await reactivatePerson(id) }
}

function useDetailData(id: string) {
  const { can } = useAuth()
  const canStructure = can('structure.view')
  const canDocuments = can('responsives.view')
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
    enabled: canStructure,
  })
  const nodes = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
    enabled: canStructure,
  })
  const documents = useQuery({
    queryKey: documentKeys.person(id),
    queryFn: () => fetchSignedDocuments({ personId: id }),
    enabled: canDocuments,
  })
  return {
    person,
    media,
    units,
    nodes,
    documents,
    error: person.error ?? media.error,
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
    onSuccess: async (outcome) => {
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      await queryClient.invalidateQueries({ queryKey: ['media'] })
      if (outcome.kind === 'ticket') {
        await queryClient.invalidateQueries({ queryKey: ['tickets'] })
        notifyTicketCreated('Tiquet creado', outcome.duplicates)
      } else {
        toast.success('Estado actualizado')
      }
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
  canManage,
  canRequest,
  onClose,
  renderMediaSection,
}: {
  person: Personnel
  media: PersonMedia[]
  documents: SignedDocument[]
  nodes: LocationNode[]
  units: Parameters<typeof PersonnelPanelView>[0]['units']
  actionProps: PersonnelPanelActionProps
  canManage: boolean
  canRequest: boolean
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
      canManage={canManage}
      canRequest={canRequest}
      onClose={onClose}
    />
  )
}

export function PersonnelDetailPage({
  id,
  renderMediaSection,
  onClose,
}: {
  id: string
  renderMediaSection: MediaSectionRender
  onClose: () => void
}) {
  const auth = useAuth()
  const canManage = auth.can('personnel.manage')
  const canRequest = auth.can('tickets.create')
  const [showForm, setShowForm] = useState(false)
  const [showTerminate, setShowTerminate] = useState(false)
  const { person, media, documents, units, nodes, error } = useDetailData(id)
  const mutation = useStatusMutation(id, () => setShowTerminate(false))
  const mediaList = media.data ?? []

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
        canManage={canManage}
        canRequest={canRequest}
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
    </>
  )
}
