import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus, Users } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import {
  fetchLocationNodes,
  fetchOrganizationalUnits,
  type LocationNode,
  type OrganizationalUnit,
} from '@/features/structure'
import { personnelKeys, structureKeys } from '@/lib/query-keys'
import { fetchPersonnel } from '../api/personnel-api'
import { emptyPersonnelFilters, hasPersonnelFilters } from '../domain/filters'
import type {
  Personnel,
  PersonnelPage as PersonnelPageData,
  PersonnelSearch,
} from '../schemas'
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
  const refetch = () => {
    void peopleQuery.refetch()
    void unitsQuery.refetch()
    void nodesQuery.refetch()
  }
  return {
    peopleQuery,
    units: unitsQuery.data ?? [],
    nodes: nodesQuery.data ?? [],
    error: peopleQuery.error ?? unitsQuery.error ?? nodesQuery.error,
    refetch,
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
          <Button type="button" className="min-h-11" onClick={onNew}>
            <Plus aria-hidden="true" />
            Nueva persona
          </Button>
        ) : undefined
      }
    />
  )
}

function PersonnelResults({
  data,
  query,
  units,
  nodes,
  onUpdate,
}: {
  data: PersonnelPageData
  query: PersonnelSearch
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<PersonnelSearch>) => void
}) {
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Sin personas"
        description="No hay personas que coincidan con los filtros."
        action={
          hasPersonnelFilters(query) ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => onUpdate(emptyPersonnelFilters)}
            >
              Limpiar filtros
            </Button>
          ) : undefined
        }
      />
    )
  }
  return (
    <>
      <PersonnelTable people={data.items} units={units} nodes={nodes} />
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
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
  const { peopleQuery, units, nodes, error, refetch } = usePersonnelData(query)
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
      {error ? (
        <ErrorAlert
          error={error}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={refetch}
            >
              Reintentar
            </Button>
          }
        />
      ) : null}
      {peopleQuery.isLoading ? <LoadingList /> : null}
      {data ? (
        <PersonnelResults
          data={data}
          query={query}
          units={units}
          nodes={nodes}
          onUpdate={onUpdate}
        />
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
