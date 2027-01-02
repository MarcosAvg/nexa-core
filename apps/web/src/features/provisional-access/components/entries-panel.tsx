import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { LoadingList } from '@/components/shared/loading-list'
import { PaginationControls } from '@/components/shared/pagination-controls'
import { RetryAlert } from '@/components/shared/retry-alert'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { provisionalAccessKeys } from '@/lib/query-keys'

import {
  deleteProvisionalEntry,
  fetchProvisionalEntries,
} from '../api/provisional-access-api'
import { statusLabel, statusTone } from '../domain/status'
import type {
  ProvisionalEntry,
  ProvisionalOptions,
  ProvisionalSearch,
} from '../schemas'
import { EditEntryDialog } from './edit-entry-dialog'

const dateFormat = new Intl.DateTimeFormat('es-MX', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function identityColumns(): Array<DataTableColumn<ProvisionalEntry>> {
  return [
    {
      id: 'person',
      header: 'Persona',
      cell: (entry) => (
        <div>
          <p className="font-medium">{entry.personName}</p>
          <p className="text-xs text-muted-foreground">
            {entry.personId === null
              ? 'Persona externa'
              : (entry.employeeNumber ?? 'Sin # empleado')}
          </p>
        </div>
      ),
    },
    {
      id: 'unit',
      header: 'Unidad',
      hideBelow: 'lg',
      cell: (entry) => entry.organizationalUnitName,
    },
    {
      id: 'building',
      header: 'Edificio / piso',
      hideBelow: 'md',
      cell: (entry) => (
        <div>
          <p>{entry.buildingName}</p>
          <p className="text-xs text-muted-foreground">
            {entry.floorName ?? '—'}
          </p>
        </div>
      ),
    },
  ]
}

function detailColumns(): Array<DataTableColumn<ProvisionalEntry>> {
  return [
    {
      id: 'reason',
      header: 'Motivo',
      cell: (entry) => (
        <div>
          <p>{entry.reasonName}</p>
          {entry.mediaTypeName ? (
            <p className="text-xs text-muted-foreground">
              Pase · {entry.mediaTypeName}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Estado al registrar',
      hideBelow: 'sm',
      cell: (entry) => (
        <StatusBadge tone={statusTone(entry.statusAtRegistration)}>
          {statusLabel(entry.statusAtRegistration)}
        </StatusBadge>
      ),
    },
    {
      id: 'recordedAt',
      header: 'Fecha',
      hideBelow: 'lg',
      cell: (entry) => (
        <span className="text-xs">
          {dateFormat.format(new Date(entry.recordedAt))}
        </span>
      ),
    },
  ]
}

function actionColumn(
  onEdit: (entry: ProvisionalEntry) => void,
  onDelete: (entry: ProvisionalEntry) => void,
): DataTableColumn<ProvisionalEntry> {
  return {
    id: 'actions',
    header: '',
    align: 'right',
    cell: (entry) => (
      <div className="flex justify-end gap-1">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={`Corregir registro de ${entry.personName}`}
          onClick={() => onEdit(entry)}
        >
          <Pencil aria-hidden="true" />
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={`Eliminar registro de ${entry.personName}`}
          onClick={() => onDelete(entry)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    ),
  }
}

function EntriesDialogs(props: {
  editing: ProvisionalEntry | null
  setEditing: (entry: ProvisionalEntry | null) => void
  deleting: ProvisionalEntry | null
  setDeleting: (entry: ProvisionalEntry | null) => void
  options: ProvisionalOptions
  remove: { isPending: boolean; error: unknown; mutate: (id: string) => void }
}) {
  return (
    <>
      {props.editing ? (
        <EditEntryDialog
          entry={props.editing}
          options={props.options}
          onClose={() => props.setEditing(null)}
        />
      ) : null}
      <ConfirmDialog
        open={Boolean(props.deleting)}
        title="Eliminar registro"
        message={`¿Eliminar el registro de ${props.deleting?.personName ?? 'la persona'}? Esta acción no se puede deshacer.`}
        isPending={props.remove.isPending}
        error={props.remove.error}
        onClose={() => props.setDeleting(null)}
        onConfirm={() => {
          if (props.deleting) props.remove.mutate(props.deleting.id)
        }}
      />
    </>
  )
}

type EntriesContentProps = {
  data: { items: ProvisionalEntry[]; total: number; pageSize: number }
  query: ProvisionalSearch
  options: ProvisionalOptions
  columns: Array<DataTableColumn<ProvisionalEntry>>
  onUpdate: (patch: Partial<ProvisionalSearch>) => void
  editing: ProvisionalEntry | null
  setEditing: (entry: ProvisionalEntry | null) => void
  deleting: ProvisionalEntry | null
  setDeleting: (entry: ProvisionalEntry | null) => void
  remove: { isPending: boolean; error: unknown; mutate: (id: string) => void }
}

function EntriesContent(props: EntriesContentProps) {
  return (
    <div className="flex flex-col gap-3">
      <DataTable
        columns={props.columns}
        rows={props.data.items}
        getRowId={(entry) => entry.id}
        empty={
          <EmptyState
            title="Sin registros"
            description="No hay accesos provisionales con estos filtros."
          />
        }
      />
      <PaginationControls
        page={props.query.page}
        pageSize={props.data.pageSize}
        total={props.data.total}
        onPageChange={(page) => props.onUpdate({ page })}
      />
      <EntriesDialogs
        editing={props.editing}
        setEditing={props.setEditing}
        deleting={props.deleting}
        setDeleting={props.setDeleting}
        options={props.options}
        remove={props.remove}
      />
    </div>
  )
}

export function EntriesPanel({
  query,
  options,
  canManage,
  onUpdate,
}: {
  query: ProvisionalSearch
  options: ProvisionalOptions
  canManage: boolean
  onUpdate: (patch: Partial<ProvisionalSearch>) => void
}) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<ProvisionalEntry | null>(null)
  const [deleting, setDeleting] = useState<ProvisionalEntry | null>(null)
  const key = JSON.stringify({ ...query, token: '' })
  const entries = useQuery({
    queryKey: provisionalAccessKeys.entries(key),
    queryFn: () => fetchProvisionalEntries(query),
    placeholderData: keepPreviousData,
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteProvisionalEntry(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['provisional-access'] })
      toast.success('Registro eliminado')
      setDeleting(null)
    },
  })
  if (entries.isLoading) return <LoadingList />
  if (entries.error) {
    return (
      <RetryAlert
        error={entries.error}
        onRetry={() => void entries.refetch()}
      />
    )
  }
  if (!entries.data) return null
  const columns = [
    ...identityColumns(),
    ...detailColumns(),
    ...(canManage ? [actionColumn(setEditing, setDeleting)] : []),
  ]
  return (
    <EntriesContent
      data={entries.data}
      query={query}
      options={options}
      columns={columns}
      onUpdate={onUpdate}
      editing={editing}
      setEditing={setEditing}
      deleting={deleting}
      setDeleting={setDeleting}
      remove={remove}
    />
  )
}
