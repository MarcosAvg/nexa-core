import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Plus, Upload, Users } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/shared/empty-state'
import { ExportMenu } from '@/components/shared/export-menu'
import { LoadingList } from '@/components/shared/loading-list'
import { RetryAlert } from '@/components/shared/retry-alert'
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
import {
  downloadPersonnelExport,
  fetchPersonAccessOptions,
  fetchPersonnel,
} from '../api/personnel-api'
import { emptyPersonnelFilters, hasPersonnelFilters } from '../domain/filters'
import type {
  Personnel,
  PersonnelPage as PersonnelPageData,
  PersonnelSearch,
} from '../schemas'
import { PersonnelImportModal } from './personnel-import-modal'
import { PersonnelFilters } from './personnel-filters'
import { PersonnelForm } from './personnel-form'
import { PersonnelTable } from './personnel-table'

function usePersonnelData(query: PersonnelSearch) {
  const auth = useAuth()
  const canStructure = auth.can('structure.view') || auth.can('personnel.view')
  const peopleQuery = useQuery({
    queryKey: personnelKeys.list(JSON.stringify(query)),
    queryFn: () => fetchPersonnel(query),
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
  const accessOptionsQuery = useQuery({
    queryKey: personnelKeys.accessOptions,
    queryFn: fetchPersonAccessOptions,
  })
  const refetch = () => {
    void peopleQuery.refetch()
    void accessOptionsQuery.refetch()
    if (canStructure) {
      void unitsQuery.refetch()
      void nodesQuery.refetch()
    }
  }
  return {
    peopleQuery,
    units: unitsQuery.data ?? [],
    nodes: nodesQuery.data ?? [],
    mediaTypes: accessOptionsQuery.data?.mediaTypes ?? [],
    error: peopleQuery.error,
    refetch,
  }
}

function PersonnelHeader({
  canManage,
  canImport,
  onNew,
  onImport,
  exportAction,
}: {
  canManage: boolean
  canImport: boolean
  onNew: () => void
  onImport: () => void
  exportAction: React.ReactNode
}) {
  return (
    <PageHeader
      title="Personal"
      description="Inventario de personas, horarios, estados y situación de acceso."
      actions={
        <div className="flex flex-wrap gap-2">
          {exportAction}
          {canImport ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={onImport}
            >
              <Upload aria-hidden="true" />
              Importar personal
            </Button>
          ) : null}
          {canManage ? (
            <Button type="button" className="min-h-11" onClick={onNew}>
              <Plus aria-hidden="true" />
              Nueva persona
            </Button>
          ) : null}
        </div>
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
  onOpen,
}: {
  data: PersonnelPageData
  query: PersonnelSearch
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onUpdate: (patch: Partial<PersonnelSearch>) => void
  onOpen: (id: string) => void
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
      <PersonnelTable
        people={data.items}
        units={units}
        nodes={nodes}
        onOpen={onOpen}
      />
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
  )
}

function PersonnelExportMenu({ query }: { query: PersonnelSearch }) {
  return (
    <ExportMenu
      filenamePrefix="Personal_Nexa"
      options={[
        {
          label: 'Hoja única',
          loadFile: () => downloadPersonnelExport(query),
        },
        {
          label: 'Separado por unidad',
          loadFile: () => downloadPersonnelExport(query, { group: 'unit' }),
        },
        {
          label: 'Todas las unidades (ZIP)',
          loadFile: () =>
            downloadPersonnelExport(query, {
              group: 'unit',
              format: 'zip',
            }),
          extension: 'zip',
        },
      ]}
    />
  )
}

export function PersonnelPage({
  query,
  onUpdate,
  onOpen,
}: {
  query: PersonnelSearch
  onUpdate: (patch: Partial<PersonnelSearch>) => void
  onOpen: (id: string) => void
}) {
  const auth = useAuth()
  const canManage = auth.can('personnel.manage') || auth.can('tickets.create')
  const canImport = auth.can('personnel.manage')
  const [form, setForm] = useState<{ item: Personnel | null } | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const { peopleQuery, units, nodes, mediaTypes, error, refetch } =
    usePersonnelData({
      ...query,
      detailId: '',
    })
  const data = peopleQuery.data

  return (
    <>
      <PersonnelHeader
        canManage={canManage}
        canImport={canImport}
        onNew={() => setForm({ item: null })}
        onImport={() => setImportOpen(true)}
        exportAction={<PersonnelExportMenu query={query} />}
      />
      <PersonnelFilters
        query={query}
        units={units}
        nodes={nodes}
        mediaTypes={mediaTypes}
        onUpdate={onUpdate}
      />
      <RetryAlert error={error} onRetry={refetch} />
      {peopleQuery.isLoading ? <LoadingList /> : null}
      {data ? (
        <PersonnelResults
          data={data}
          query={query}
          units={units}
          nodes={nodes}
          onUpdate={onUpdate}
          onOpen={onOpen}
        />
      ) : null}
      <PersonnelDialogs
        form={form}
        importOpen={importOpen}
        onCloseForm={() => setForm(null)}
        onCloseImport={() => setImportOpen(false)}
        onOpen={onOpen}
      />
    </>
  )
}

function PersonnelDialogs({
  form,
  importOpen,
  onCloseForm,
  onCloseImport,
  onOpen,
}: {
  form: { item: Personnel | null } | null
  importOpen: boolean
  onCloseForm: () => void
  onCloseImport: () => void
  onOpen: (id: string) => void
}) {
  return (
    <>
      {form ? (
        <PersonnelForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          onClose={onCloseForm}
          onCreated={(person) => onOpen(person.id)}
        />
      ) : null}
      {importOpen ? (
        <PersonnelImportModal open onClose={onCloseImport} />
      ) : null}
    </>
  )
}
