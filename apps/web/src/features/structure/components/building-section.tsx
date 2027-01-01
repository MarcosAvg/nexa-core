import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { useReorder, type DragController } from '@/components/shared/reorder'
import { SectionHeader } from '@/components/shared/section-header'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { structureKeys } from '@/lib/query-keys'
import {
  deleteBuilding,
  deleteFloor,
  deleteSpecialAccess,
  fetchBuildings,
  reorderBuildings,
} from '../api/structure-api'
import type { Building } from '../schemas'
import { BuildingForm } from './building-form'
import { BuildingCard } from './building-card'
import type {
  ChildCallbacks,
  ChildTarget,
  DeleteTarget,
} from './building-types'
import { StructureChildForm } from './structure-child-form'

const NO_BUILDINGS: Building[] = []

function deleteLabel(kind: DeleteTarget['kind']): string {
  if (kind === 'building') return 'edificio'
  if (kind === 'floor') return 'piso'
  return 'acceso especial'
}

function DeleteDialog({
  target,
  onClose,
}: {
  target: DeleteTarget
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const label = deleteLabel(target.kind)
  const mutation = useMutation({
    mutationFn: () => {
      if (target.kind === 'building') return deleteBuilding(target.id)
      if (target.kind === 'floor') return deleteFloor(target.id)
      return deleteSpecialAccess(target.id)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['structure'] })
      await queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success(`${label} eliminado`)
      onClose()
    },
  })
  return (
    <ConfirmDialog
      open
      title={`Eliminar ${label}`}
      message={`¿Eliminar "${target.name}"? Si está en uso, no se podrá eliminar.`}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={() => mutation.mutate()}
      onClose={onClose}
    />
  )
}

function BuildingsHeader({
  canManage,
  onNew,
}: {
  canManage: boolean
  onNew: () => void
}) {
  return (
    <SectionHeader
      title="Edificios"
      description="Cada edificio contiene sus propios pisos y accesos especiales."
      actions={
        canManage ? (
          <Button type="button" size="sm" className="min-h-11" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nuevo edificio
          </Button>
        ) : undefined
      }
    />
  )
}

function useBuildingsSection() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: structureKeys.buildings,
    queryFn: fetchBuildings,
  })
  const { ordered, controller } = useReorder(
    query.data ?? NO_BUILDINGS,
    async (ids) => {
      await reorderBuildings(ids)
      await queryClient.invalidateQueries({ queryKey: ['structure'] })
      await queryClient.invalidateQueries({ queryKey: ['tickets'] })
    },
  )
  return {
    query,
    buildings: query.isLoading ? undefined : ordered,
    reorder: controller,
  }
}

function BuildingsContent({
  buildings,
  isLoading,
  error,
  canManage,
  reorder,
  onNew,
  onEdit,
  onDelete,
  childCallbacks,
}: {
  buildings: Building[] | undefined
  isLoading: boolean
  error: unknown
  canManage: boolean
  reorder: DragController
  onNew: () => void
  onEdit: (item: Building) => void
  onDelete: (item: Building) => void
  childCallbacks: ChildCallbacks
}) {
  return (
    <>
      <BuildingsHeader canManage={canManage} onNew={onNew} />
      {error ? <ErrorAlert error={error} /> : null}
      {isLoading ? <LoadingList /> : null}
      {buildings?.length === 0 ? (
        <EmptyState
          title="Sin edificios"
          description="Aún no hay edificios registrados."
        />
      ) : null}
      <div className="flex flex-col gap-2">
        {buildings?.map((building) => (
          <BuildingCard
            key={building.id}
            building={building}
            canManage={canManage}
            reorder={reorder}
            callbacks={{
              ...childCallbacks,
              onEditBuilding: onEdit,
              onDeleteBuilding: onDelete,
            }}
          />
        ))}
      </div>
    </>
  )
}

export function BuildingSection() {
  const canManage = useAuth().can('structure.manage')
  const { query, buildings, reorder } = useBuildingsSection()
  const [buildingForm, setBuildingForm] = useState<{
    item: Building | null
  } | null>(null)
  const [childForm, setChildForm] = useState<ChildTarget | null>(null)
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null)
  const removeTarget = (target: DeleteTarget) => setDeleting(target)
  return (
    <section className="flex flex-col gap-4">
      <BuildingsContent
        buildings={buildings}
        isLoading={query.isLoading}
        error={query.error}
        canManage={canManage}
        reorder={reorder}
        onNew={() => setBuildingForm({ item: null })}
        onEdit={(item) => setBuildingForm({ item })}
        onDelete={(item) =>
          removeTarget({ kind: 'building', id: item.id, name: item.name })
        }
        childCallbacks={{
          onAdd: setChildForm,
          onEdit: setChildForm,
          onDelete: removeTarget,
        }}
      />
      {buildingForm ? (
        <BuildingForm
          key={buildingForm.item?.id ?? 'new'}
          item={buildingForm.item}
          onClose={() => setBuildingForm(null)}
        />
      ) : null}
      {childForm ? (
        <StructureChildForm
          key={childForm.item?.id ?? `${childForm.kind}-new`}
          kind={childForm.kind}
          buildingId={childForm.buildingId}
          item={childForm.item}
          onClose={() => setChildForm(null)}
        />
      ) : null}
      {deleting ? (
        <DeleteDialog target={deleting} onClose={() => setDeleting(null)} />
      ) : null}
    </section>
  )
}
