import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { ErrorAlert } from '@/components/shared/error-alert'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
} from '@/features/structure'
import { personnelKeys, structureKeys } from '@/lib/query-keys'
import { fetchPersonnel } from '../api/personnel-api'
import type { Personnel, PersonnelSearch } from '../schemas'
import { PersonnelFilters } from './personnel-filters'
import { PersonnelForm } from './personnel-form'
import { PersonnelTable } from './personnel-table'

function usePersonnelData(query: PersonnelSearch) {
  const peopleQuery = useQuery({
    queryKey: personnelKeys.list(JSON.stringify(query)),
    queryFn: () => fetchPersonnel(query),
    placeholderData: keepPreviousData,
  })
  const unitsQuery = useQuery({
    queryKey: structureKeys.organizationalUnits,
    queryFn: fetchOrganizationalUnits,
  })
  const nodesQuery = useQuery({
    queryKey: structureKeys.locationNodes,
    queryFn: fetchLocationNodes,
  })
  return {
    peopleQuery,
    units: unitsQuery.data ?? [],
    nodes: nodesQuery.data ?? [],
    error: peopleQuery.error ?? unitsQuery.error ?? nodesQuery.error,
  }
}

function PersonnelHeader({
  canManage,
  onNew,
}: {
  canManage: boolean
  onNew: () => void
}) {
  return (
    <PageHeader
      title="Personal"
      description="Inventario de personas, horarios, estados y situación de acceso."
      actions={
        canManage ? (
          <Button type="button" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nueva persona
          </Button>
        ) : undefined
      }
    />
  )
}

export function PersonnelPage({
  query,
  onUpdate,
}: {
  query: PersonnelSearch
  onUpdate: (patch: Partial<PersonnelSearch>) => void
}) {
  const canManage = useAuth().can('personnel.manage')
  const [form, setForm] = useState<{ item: Personnel | null } | null>(null)
  const { peopleQuery, units, nodes, error } = usePersonnelData(query)
  const data = peopleQuery.data

  return (
    <>
      <PersonnelHeader
        canManage={canManage}
        onNew={() => setForm({ item: null })}
      />
      <PersonnelFilters
        query={query}
        units={units}
        nodes={nodes}
        onUpdate={onUpdate}
      />
      {error ? <ErrorAlert error={error} /> : null}
      {peopleQuery.isLoading ? (
        <p role="status" className="text-sm text-muted-foreground">
          Cargando personal…
        </p>
      ) : null}
      {data ? (
        <>
          {data.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No hay personas que coincidan con los filtros.
            </p>
          ) : (
            <PersonnelTable people={data.items} units={units} nodes={nodes} />
          )}
          <PaginationControls
            page={query.page}
            pageSize={data.pageSize}
            total={data.total}
            onPageChange={(page) => onUpdate({ page })}
          />
        </>
      ) : null}
      {form ? (
        <PersonnelForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          onClose={() => setForm(null)}
        />
      ) : null}
    </>
  )
}
