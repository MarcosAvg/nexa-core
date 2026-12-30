import { useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'

import {
  ReorderButtons,
  ReorderHandle,
  useReorder,
  type DragController,
} from '@/components/shared/reorder'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { reorderFloors, reorderSpecialAccesses } from '../api/structure-api'
import type { Floor, SpecialAccess } from '../schemas'
import type { ChildCallbacks, ChildKind } from './building-types'

function useChildReorder(
  items: Array<Floor | SpecialAccess>,
  kind: ChildKind,
): { ordered: Array<Floor | SpecialAccess>; controller: DragController } {
  const queryClient = useQueryClient()
  return useReorder(items, async (ids) => {
    if (kind === 'floor') {
      await reorderFloors(ids)
    } else {
      await reorderSpecialAccesses(ids)
    }
    await queryClient.invalidateQueries({ queryKey: ['structure'] })
    await queryClient.invalidateQueries({ queryKey: ['personnel'] })
  })
}

function ChildChipActions({
  item,
  kind,
  buildingId,
  callbacks,
  reorder,
}: {
  item: Floor | SpecialAccess
  kind: ChildKind
  buildingId: string
  callbacks: ChildCallbacks
  reorder: DragController
}) {
  return (
    <>
      <ReorderButtons id={item.id} label={item.name} controller={reorder} />
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-9"
        aria-label={`Editar ${item.name}`}
        onClick={() => callbacks.onEdit({ kind, buildingId, item })}
      >
        <Pencil aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-9"
        aria-label={`Eliminar ${item.name}`}
        onClick={() =>
          callbacks.onDelete({
            kind: kind === 'floor' ? 'floor' : 'special',
            id: item.id,
            name: item.name,
          })
        }
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </>
  )
}

function ChildChip({
  item,
  kind,
  buildingId,
  canManage,
  callbacks,
  reorder,
}: {
  item: Floor | SpecialAccess
  kind: ChildKind
  buildingId: string
  canManage: boolean
  callbacks: ChildCallbacks
  reorder: DragController
}) {
  return (
    <li
      {...reorder.targetProps(item.id)}
      className="flex items-center gap-0.5 rounded-lg border bg-background pr-1 text-sm data-[dragging=true]:opacity-50 data-[over=true]:ring-2 data-[over=true]:ring-ring"
    >
      {canManage ? (
        <ReorderHandle
          id={item.id}
          label={item.name}
          controller={reorder}
          className="size-9"
        />
      ) : null}
      <span
        className={cn(
          'max-w-52 truncate px-1',
          item.isActive ? '' : 'text-muted-foreground',
        )}
      >
        {item.name}
        {item.isActive ? '' : ' · Inactivo'}
      </span>
      {canManage ? (
        <ChildChipActions
          item={item}
          kind={kind}
          buildingId={buildingId}
          callbacks={callbacks}
          reorder={reorder}
        />
      ) : null}
    </li>
  )
}

export function ChildGroup({
  title,
  items,
  kind,
  buildingId,
  canManage,
  callbacks,
}: {
  title: string
  items: Array<Floor | SpecialAccess>
  kind: ChildKind
  buildingId: string
  canManage: boolean
  callbacks: ChildCallbacks
}) {
  const { ordered, controller } = useChildReorder(items, kind)
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-medium">{title}</h4>
        {canManage ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            onClick={() => callbacks.onAdd({ kind, buildingId, item: null })}
          >
            <Plus aria-hidden="true" />
            Agregar
          </Button>
        ) : null}
      </div>
      {ordered.length === 0 ? (
        <p className="text-xs text-muted-foreground">Sin registros.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {ordered.map((item) => (
            <ChildChip
              key={item.id}
              item={item}
              kind={kind}
              buildingId={buildingId}
              canManage={canManage}
              callbacks={callbacks}
              reorder={controller}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
