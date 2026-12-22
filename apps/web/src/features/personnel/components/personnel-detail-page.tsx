import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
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
import type { Personnel } from '../schemas'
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

export function PersonnelDetailPage({ id }: { id: string }) {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [showTerminate, setShowTerminate] = useState(false)
  const { person, media, units, nodes, error } = useDetailData(id)
  const mutation = useMutation({
    mutationFn: (action: Action) => runAction(id, action),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success('Estado actualizado')
      setShowTerminate(false)
    },
  })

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
      <DetailHeader {...actionProps} />
      <PersonnelMobileActions {...actionProps} />
      {mutation.error && !showTerminate ? (
        <ErrorAlert error={mutation.error} />
      ) : null}
      <DetailDataCard
        person={data}
        units={units.data ?? []}
        nodes={nodes.data ?? []}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <DetailScheduleCard person={data} />
        <DetailMediaCard media={media.data ?? []} />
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
