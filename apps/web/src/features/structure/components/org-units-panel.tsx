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
  deleteOrgUnit,
  fetchOrganizationalUnits,
  fetchOrgTypes,
} from '../api/structure-api'
import type { OrganizationalUnit, OrgType } from '../schemas'
import { OrgUnitForm } from './org-unit-form'
import { OrgUnitRows } from './org-unit-rows'

function useOrgUnitsData() {
  const unitsQuery = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const typesQuery = useQuery({
    queryKey: structureKeys.orgTypes,
    queryFn: fetchOrgTypes,
  })
  const refetch = () => {
    void unitsQuery.refetch()
    void typesQuery.refetch()
  }
  return {
    unitsQuery,
    typesQuery,
    error: unitsQuery.error ?? typesQuery.error,
    refetch,
  }
}

function UnitDeleteDialog({
  unit,
  onClose,
}: {
  unit: OrganizationalUnit
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => deleteOrgUnit(unit.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: structureKeys.organizationalUnits,
      })
      toast.success('Unidad eliminada')
      onClose()
    },
  })
  return (
    <ConfirmDialog
      open
      title="Eliminar unidad"
      message={`¿Eliminar "${unit.name}"? Si está en uso o tiene hijas, el servidor lo impedirá.`}
      isPending={mutation.isPending}
      error={mutation.error}
      onConfirm={() => mutation.mutate()}
      onClose={onClose}
    />
  )
}

function OrgUnitsHeader({
  canManage,
  onNew,
}: {
  canManage: boolean
  onNew: () => void
}) {
  return (
    <SectionHeader
      title="Unidades organizacionales"
      description="Adscripción jerárquica opcional para el personal."
      actions={
        canManage ? (
          <Button type="button" size="sm" className="min-h-11" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nueva unidad
          </Button>
        ) : undefined
      }
    />
  )
}

function OrgUnitsContent({
  units,
  types,
  error,
  loading,
  canManage,
  onEdit,
  onDelete,
  onRetry,
}: {
  units: OrganizationalUnit[] | undefined
  types: OrgType[] | undefined
  error: unknown
  loading: boolean
  canManage: boolean
  onEdit: (unit: OrganizationalUnit) => void
  onDelete: (unit: OrganizationalUnit) => void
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
      {units && types && units.length === 0 ? (
        <EmptyState
          title="Sin unidades"
          description="Aún no hay unidades organizacionales."
        />
      ) : null}
      {units && types && units.length > 0 ? (
        <OrgUnitRows
          units={units}
          types={types}
          canManage={canManage}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ) : null}
    </>
  )
}

export function OrgUnitsPanel() {
  const canManage = useAuth().can('structure.manage')
  const [form, setForm] = useState<{ item: OrganizationalUnit | null } | null>(
    null,
  )
  const [deleting, setDeleting] = useState<OrganizationalUnit | null>(null)
  const { unitsQuery, typesQuery, error, refetch } = useOrgUnitsData()
  const units = unitsQuery.data
  const types = typesQuery.data
  return (
    <section className="flex flex-col gap-4">
      <OrgUnitsHeader
        canManage={canManage}
        onNew={() => setForm({ item: null })}
      />
      <OrgUnitsContent
        units={units}
        types={types}
        error={error}
        loading={unitsQuery.isLoading}
        canManage={canManage}
        onEdit={(unit) => setForm({ item: unit })}
        onDelete={setDeleting}
        onRetry={refetch}
      />
      {form && units && types ? (
        <OrgUnitForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          units={units}
          types={types}
          onClose={() => setForm(null)}
        />
      ) : null}
      {deleting ? (
        <UnitDeleteDialog
          key={deleting.id}
          unit={deleting}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </section>
  )
}
