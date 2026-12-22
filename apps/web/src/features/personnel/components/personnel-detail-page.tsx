import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
  type LocationNode,
} from '@/features/structure'
import { personnelKeys, structureKeys } from '@/lib/query-keys'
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
  return {
    person,
    media,
    units,
    nodes,
    error: person.error ?? media.error ?? units.error ?? nodes.error,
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

function MediaSection({
  person,
  media,
  nodes,
  render,
}: {
  person: Personnel
  media: PersonMedia[]
  nodes: LocationNode[]
  render?: MediaSectionRender
}) {
  if (render) return render(person, media, nodes)
  return <DetailMediaCard media={media} />
}

export function PersonnelDetailPage({
  id,
  renderMediaSection,
}: {
  id: string
  renderMediaSection?: MediaSectionRender
}) {
  const [showForm, setShowForm] = useState(false)
  const [showTerminate, setShowTerminate] = useState(false)
  const { person, media, units, nodes, error } = useDetailData(id)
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
  return (
    <>
      <DetailHeader {...actionProps} />
      <PersonnelMobileActions {...actionProps} />
      {mutation.error && !showTerminate ? (
        <ErrorAlert error={mutation.error} />
      ) : null}
      <DetailDataCard person={data} units={unitList} nodes={nodeList} />
      <PersonAccessCard person={data} nodes={nodeList} />
      <div className="grid gap-4 md:grid-cols-2">
        <DetailScheduleCard person={data} />
        <MediaSection
          person={data}
          media={media.data ?? []}
          nodes={nodeList}
          render={renderMediaSection}
        />
      </div>
      {showForm ? (
        <PersonnelForm item={data} onClose={() => setShowForm(false)} />
      ) : null}
      <TerminateDialog
        open={showTerminate}
        isPending={mutation.isPending}
        error={mutation.error}
        onClose={() => setShowTerminate(false)}
        onConfirm={(mediaAction) =>
          mutation.mutate({ kind: 'terminate', mediaAction })
        }
      />
    </>
  )
}
