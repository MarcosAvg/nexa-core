import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { SectionHeader } from '@/components/shared/section-header'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { structureKeys } from '@/lib/query-keys'
import {
  deleteLocationNode,
  fetchLocationNodes,
  fetchLocationTypes,
} from '../api/structure-api'
import type { LocationNode, LocationType } from '../schemas'
import { LocationNodeForm } from './location-node-form'
import { LocationNodeRows } from './location-node-rows'

function useLocationNodesData() {
  const nodesQuery = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  const typesQuery = useQuery({
    queryKey: structureKeys.locationTypes,
    queryFn: fetchLocationTypes,
  })
  const refetch = () => {
    void nodesQuery.refetch()
    void typesQuery.refetch()
  }
  return {
    nodesQuery,
    typesQuery,
    error: nodesQuery.error ?? typesQuery.error,
    refetch,
  }
}

function NodeDeleteDialog({
  node,
  onClose,
}: {
  node: LocationNode
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteLocationNode(node.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: structureKeys.locationNodes,
      })
      toast.success('Nodo eliminado')
      onClose()
    },
  })
  return (
    <ConfirmDialog
      open
      title="Eliminar nodo"
      message={`¿Eliminar "${node.name}"? Si tiene hijos o referencias, el servidor lo impedirá.`}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={() => mutation.mutate()}
      onClose={onClose}
    />
  )
}

function LocationNodesHeader({
  canManage,
  onNew,
}: {
  canManage: boolean
  onNew: () => void
}) {
  return (
    <SectionHeader
      title="Nodos físicos"
      description="Edificios, pisos, áreas y accesos especiales en árbol."
      actions={
        canManage ? (
          <Button type="button" size="sm" className="min-h-11" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nuevo nodo
          </Button>
        ) : undefined
      }
    />
  )
}

function LocationNodesContent({
  nodes,
  types,
  error,
  loading,
  canManage,
  onEdit,
  onDelete,
  onRetry,
}: {
  nodes: LocationNode[] | undefined
  types: LocationType[] | undefined
  error: unknown
  loading: boolean
  canManage: boolean
  onEdit: (node: LocationNode) => void
  onDelete: (node: LocationNode) => void
  onRetry: () => void
}) {
  return (
    <>
      {error ? (
        <ErrorAlert
          error={error}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={onRetry}
            >
              Reintentar
            </Button>
          }
        />
      ) : null}
      {loading ? <LoadingList /> : null}
      {nodes && types && nodes.length === 0 ? (
        <EmptyState
          title="Sin nodos"
          description="Aún no hay nodos físicos en la estructura."
        />
      ) : null}
      {nodes && types && nodes.length > 0 ? (
        <LocationNodeRows
          nodes={nodes}
          types={types}
          canManage={canManage}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ) : null}
    </>
  )
}

export function LocationNodesPanel() {
  const canManage = useAuth().can('structure.manage')
  const [form, setForm] = useState<{ item: LocationNode | null } | null>(null)
  const [deleting, setDeleting] = useState<LocationNode | null>(null)
  const { nodesQuery, typesQuery, error, refetch } = useLocationNodesData()
  const nodes = nodesQuery.data
  const types = typesQuery.data
  return (
    <section className="flex flex-col gap-4">
      <LocationNodesHeader
        canManage={canManage}
        onNew={() => setForm({ item: null })}
      />
      <LocationNodesContent
        nodes={nodes}
        types={types}
        error={error}
        loading={nodesQuery.isLoading}
        canManage={canManage}
        onEdit={(node) => setForm({ item: node })}
        onDelete={setDeleting}
        onRetry={refetch}
      />
      {form && nodes && types ? (
        <LocationNodeForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          nodes={nodes}
          types={types}
          onClose={() => setForm(null)}
        />
      ) : null}
      {deleting ? (
        <NodeDeleteDialog
          key={deleting.id}
          node={deleting}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </section>
  )
}
