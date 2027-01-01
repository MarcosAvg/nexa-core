import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/features/auth'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
} from '@/features/structure'
import { apiErrorMessage } from '@/lib/api-error'
import { openBccMailto } from '@/lib/mailto'
import { directoryKeys, structureKeys } from '@/lib/query-keys'
import {
  fetchDirectoryContacts,
  fetchDirectoryEmails,
  removeDirectoryContact,
} from '../api/directory-api'
import type { DirectoryContact, DirectorySearch } from '../schemas'

export function useDirectoryData(query: DirectorySearch) {
  const auth = useAuth()
  const canStructure = auth.can('structure.view') || auth.can('personnel.view')
  const contactsQuery = useQuery({
    queryKey: directoryKeys.list(JSON.stringify(query)),
    queryFn: () => fetchDirectoryContacts(query),
    placeholderData: keepPreviousData,
  })
  const unitsQuery = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
    enabled: canStructure,
  })
  const nodesQuery = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
    enabled: canStructure,
  })
  const refetch = () => {
    void contactsQuery.refetch()
    if (canStructure) {
      void unitsQuery.refetch()
      void nodesQuery.refetch()
    }
  }
  return {
    contactsQuery,
    units: unitsQuery.data ?? [],
    nodes: nodesQuery.data ?? [],
    error: contactsQuery.error ?? unitsQuery.error ?? nodesQuery.error,
    refetch,
  }
}

export function useRemoveDirectoryContact(onDone: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (personId: string) => removeDirectoryContact(personId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: directoryKeys.root })
      toast.success('Contacto eliminado del directorio')
      onDone()
    },
  })
}

export function useEmailAllDirectoryContacts(query: DirectorySearch) {
  return useMutation({
    mutationFn: () => fetchDirectoryEmails(query),
    onSuccess: (emails) => {
      if (emails.length === 0) {
        toast.error('No hay correos disponibles con estos filtros.')
        return
      }
      openBccMailto(emails)
    },
    onError: (error) => {
      toast.error(apiErrorMessage(error, 'No se pudo preparar el correo'))
    },
  })
}

export function useDirectoryPageState(query: DirectorySearch) {
  const canManage = useAuth().can('personnel.manage')
  const dataHook = useDirectoryData(query)
  const [addOpen, setAddOpen] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<DirectoryContact | null>(
    null,
  )
  const removeMutation = useRemoveDirectoryContact(() => setRemoveTarget(null))
  const emailAll = useEmailAllDirectoryContacts(query)
  const data = dataHook.contactsQuery.data
  return {
    canManage,
    ...dataHook,
    data,
    contacts: data?.items ?? [],
    addOpen,
    setAddOpen,
    removeTarget,
    removeMutation,
    emailAll,
    canEmailAll: Boolean(data && data.total > 0),
    requestRemove: (contact: DirectoryContact) => {
      removeMutation.reset()
      setRemoveTarget(contact)
    },
    confirmRemove: () => {
      if (removeTarget) removeMutation.mutate(removeTarget.personId)
    },
    closeRemove: () => {
      if (removeMutation.isPending) return
      removeMutation.reset()
      setRemoveTarget(null)
    },
  }
}
