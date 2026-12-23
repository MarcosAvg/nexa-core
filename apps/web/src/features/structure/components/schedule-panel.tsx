import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import { CatalogDeleteDialog } from '@/components/shared/catalog-delete-dialog'
import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { ErrorAlert } from '@/components/shared/error-alert'
import { LoadingList } from '@/components/shared/loading-list'
import { SectionHeader } from '@/components/shared/section-header'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth'
import { structureKeys } from '@/lib/query-keys'
import { deleteSchedule, fetchSchedules } from '../api/structure-api'
import type { Schedule } from '../schemas'
import { SCHEDULE_DAY_LABELS, ScheduleForm } from './schedule-form'

type ScheduleActionHandlers = {
  onEdit: (item: Schedule) => void
  onDelete: (item: Schedule) => void
}

function daysLabel(days: number[]): string {
  return days.map((day) => SCHEDULE_DAY_LABELS[day] ?? day).join(', ')
}

function ScheduleActions({
  item,
  onEdit,
  onDelete,
}: ScheduleActionHandlers & { item: Schedule }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        onClick={() => onEdit(item)}
      >
        Editar
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        onClick={() => onDelete(item)}
      >
        Eliminar
      </Button>
    </div>
  )
}

function scheduleColumns(
  canManage: boolean,
  onEdit: (item: Schedule) => void,
  onDelete: (item: Schedule) => void,
) {
  const columns: Array<DataTableColumn<Schedule>> = [
    { id: 'name', header: 'Nombre', cell: (item: Schedule) => item.name },
    {
      id: 'days',
      header: 'Días laborables',
      cell: (item: Schedule) => daysLabel(item.days),
    },
  ]
  if (canManage) {
    columns.push({
      id: 'actions',
      header: 'Acciones',
      align: 'right' as const,
      cell: (item: Schedule) => (
        <ScheduleActions item={item} onEdit={onEdit} onDelete={onDelete} />
      ),
    })
  }
  return columns
}

function ScheduleList({
  items,
  canManage,
  onEdit,
  onDelete,
}: ScheduleActionHandlers & { items: Schedule[]; canManage: boolean }) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={items}
          getRowId={(item) => item.id}
          columns={scheduleColumns(canManage, onEdit, onDelete)}
        />
      </div>
      <div className="flex flex-col gap-3 lg:hidden">
        {items.map((item) => (
          <article
            key={item.id}
            className="flex flex-col gap-2 rounded-xl border bg-card p-4"
          >
            <h3 className="font-medium">{item.name}</h3>
            <p className="text-sm text-muted-foreground">
              {daysLabel(item.days)}
            </p>
            {canManage ? (
              <ScheduleActions
                item={item}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ) : null}
          </article>
        ))}
      </div>
    </>
  )
}

function SchedulesContent({
  items,
  isLoading,
  error,
  canManage,
  onNew,
  onEdit,
  onDelete,
}: ScheduleActionHandlers & {
  items: Schedule[] | undefined
  isLoading: boolean
  error: unknown
  canManage: boolean
  onNew: () => void
}) {
  return (
    <>
      <SectionHeader
        title="Horarios"
        description="Jornadas con días laborables preestablecidos para asignar al personal."
        actions={
          canManage ? (
            <Button
              type="button"
              size="sm"
              className="min-h-11"
              onClick={onNew}
            >
              <Plus aria-hidden="true" />
              Nuevo horario
            </Button>
          ) : undefined
        }
      />
      {error ? <ErrorAlert error={error} /> : null}
      {isLoading ? <LoadingList /> : null}
      {items?.length === 0 ? (
        <EmptyState
          title="Sin horarios"
          description="Crea un horario para asignarlo al personal."
        />
      ) : null}
      {items && items.length > 0 ? (
        <ScheduleList
          items={items}
          canManage={canManage}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ) : null}
    </>
  )
}

export function SchedulePanel() {
  const canManage = useAuth().can('catalogs.manage')
  const queryClient = useQueryClient()
  const [form, setForm] = useState<{ item: Schedule | null } | null>(null)
  const [deleting, setDeleting] = useState<Schedule | null>(null)
  const query = useQuery({
    queryKey: structureKeys.schedules,
    queryFn: fetchSchedules,
  })
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: structureKeys.schedules })
    await queryClient.invalidateQueries({ queryKey: ['personnel'] })
    await queryClient.invalidateQueries({ queryKey: ['tickets'] })
  }
  return (
    <section className="flex flex-col gap-4">
      <SchedulesContent
        items={query.data}
        isLoading={query.isLoading}
        error={query.error}
        canManage={canManage}
        onNew={() => setForm({ item: null })}
        onEdit={(item) => setForm({ item })}
        onDelete={setDeleting}
      />
      {form ? (
        <ScheduleForm
          key={form.item?.id ?? 'new'}
          item={form.item}
          onSaved={invalidate}
          onClose={() => setForm(null)}
        />
      ) : null}
      {deleting ? (
        <CatalogDeleteDialog
          item={deleting}
          deleteItem={deleteSchedule}
          onSaved={invalidate}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </section>
  )
}
