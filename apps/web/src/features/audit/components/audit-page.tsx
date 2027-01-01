import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ScrollText } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { PageHeader } from '@/components/shared/page-header'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { auditKeys } from '@/lib/query-keys'
import { fetchAuditEvents, fetchAuditOptions } from '../api/audit-api'
import type { AuditPage as AuditPageData, AuditSearch } from '../schemas'
import {
  AuditFilters,
  auditHasFilters,
  emptyAuditFilters,
} from './audit-filters'
import { AuditPurgeDialog } from './audit-purge-dialog'
import { AuditTable } from './audit-table'

function AuditHeader({
  canPurge,
  onPurge,
}: {
  canPurge: boolean
  onPurge: () => void
}) {
  return (
    <PageHeader
      title="Auditoría"
      description="Historial de cambios y movimientos de la instancia."
      actions={
        canPurge ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onPurge}
          >
            Eliminar eventos
          </Button>
        ) : undefined
      }
    />
  )
}

function AuditResults({
  data,
  query,
  onUpdate,
}: {
  data: AuditPageData
  query: AuditSearch
  onUpdate: (patch: Partial<AuditSearch>) => void
}) {
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={ScrollText}
        title="Sin eventos"
        description="No hay eventos que coincidan con los filtros."
        action={
          auditHasFilters(query) ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => onUpdate(emptyAuditFilters)}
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
      <AuditTable items={data.items} />
      <PaginationControls
        page={query.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(page) => onUpdate({ page })}
      />
    </>
  )
}

export function AuditPage({
  query,
  onUpdate,
}: {
  query: AuditSearch
  onUpdate: (patch: Partial<AuditSearch>) => void
}) {
  const canPurge = useAuth().can('audit.purge')
  const [showPurge, setShowPurge] = useState(false)
  const eventsQuery = useQuery({
    queryKey: auditKeys.list(JSON.stringify(query)),
    queryFn: () => fetchAuditEvents(query),
    placeholderData: keepPreviousData,
  })
  const optionsQuery = useQuery({
    queryKey: auditKeys.options,
    queryFn: fetchAuditOptions,
  })
  const data = eventsQuery.data
  return (
    <>
      <AuditHeader canPurge={canPurge} onPurge={() => setShowPurge(true)} />
      <AuditFilters
        query={query}
        options={optionsQuery.data}
        onUpdate={onUpdate}
      />
      {eventsQuery.error ? (
        <ErrorAlert
          error={eventsQuery.error}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => void eventsQuery.refetch()}
            >
              Reintentar
            </Button>
          }
        />
      ) : null}
      {eventsQuery.isLoading ? <LoadingList /> : null}
      {data ? (
        <AuditResults data={data} query={query} onUpdate={onUpdate} />
      ) : null}
      {showPurge ? (
        <AuditPurgeDialog onClose={() => setShowPurge(false)} />
      ) : null}
    </>
  )
}
