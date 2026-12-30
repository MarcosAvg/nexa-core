import { useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'

import {
  ReorderButtons,
  ReorderHandle,
  useReorder,
  type DragController,
} from '@/components/shared/reorder'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { flattenTree } from '@/lib/tree'
import { cn } from '@/lib/utils'
import { reorderOrganizationalUnits } from '../api/structure-api'
import type { OrganizationalUnit } from '../schemas'

type Handlers = {
  canManage: boolean
  childrenOf: (parentId: string) => OrganizationalUnit[]
  onAddChild: (unit: OrganizationalUnit) => void
  onEdit: (unit: OrganizationalUnit) => void
  onDelete: (unit: OrganizationalUnit) => void
}

function UnitActions({
  unit,
  reorder,
  handlers,
}: {
  unit: OrganizationalUnit
  reorder: DragController
  handlers: Handlers
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <ReorderHandle id={unit.id} label={unit.name} controller={reorder} />
      <ReorderButtons id={unit.id} label={unit.name} controller={reorder} />
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label={`Agregar subunidad a ${unit.name}`}
        title="Agregar subunidad"
        onClick={() => handlers.onAddChild(unit)}
      >
        <Plus aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label={`Editar ${unit.name}`}
        onClick={() => handlers.onEdit(unit)}
      >
        <Pencil aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label={`Eliminar ${unit.name}`}
        onClick={() => handlers.onDelete(unit)}
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </div>
  )
}

function UnitExpandButton({
  unit,
  expanded,
  hasChildren,
  panelId,
  onToggle,
}: {
  unit: OrganizationalUnit
  expanded: boolean
  hasChildren: boolean
  panelId: string
  onToggle: () => void
}) {
  if (!hasChildren) {
    return <span aria-hidden="true" className="size-11 shrink-0" />
  }
  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      aria-expanded={expanded}
      aria-controls={panelId}
      aria-label={
        expanded
          ? `Contraer subunidades de ${unit.name}`
          : `Expandir subunidades de ${unit.name}`
      }
      onClick={onToggle}
    >
      <ChevronRight
        aria-hidden="true"
        className={cn('transition-transform', expanded && 'rotate-90')}
      />
    </Button>
  )
}

function UnitRow({
  unit,
  depth,
  expanded,
  hasChildren,
  panelId,
  reorder,
  handlers,
  onToggle,
}: {
  unit: OrganizationalUnit
  depth: number
  expanded: boolean
  hasChildren: boolean
  panelId: string
  reorder: DragController
  handlers: Handlers
  onToggle: () => void
}) {
  return (
    <div
      className="flex min-h-11 items-center gap-1 rounded-lg border bg-card px-1 data-[over=true]:ring-2 data-[over=true]:ring-ring"
      style={{ marginLeft: `${Math.min(depth, 8) * 16}px` }}
    >
      <UnitExpandButton
        unit={unit}
        expanded={expanded}
        hasChildren={hasChildren}
        panelId={panelId}
        onToggle={onToggle}
      />
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-sm font-medium',
          unit.isActive ? '' : 'text-muted-foreground',
        )}
      >
        {unit.name}
      </span>
      {unit.isActive ? null : (
        <StatusBadge tone="neutral" className="shrink-0">
          Inactiva
        </StatusBadge>
      )}
      {handlers.canManage ? (
        <UnitActions unit={unit} reorder={reorder} handlers={handlers} />
      ) : null}
    </div>
  )
}

function UnitNode({
  unit,
  depth,
  reorder,
  handlers,
}: {
  unit: OrganizationalUnit
  depth: number
  reorder: DragController
  handlers: Handlers
}) {
  const children = handlers.childrenOf(unit.id)
  const [expanded, setExpanded] = useState(true)
  const hasChildren = children.length > 0
  const panelId = `unit-${unit.id}-children`
  return (
    <li
      {...reorder.targetProps(unit.id)}
      className="list-none data-[dragging=true]:opacity-50"
    >
      <UnitRow
        unit={unit}
        depth={depth}
        expanded={expanded}
        hasChildren={hasChildren}
        panelId={panelId}
        reorder={reorder}
        handlers={handlers}
        onToggle={() => setExpanded((value) => !value)}
      />
      {expanded && hasChildren ? (
        <div id={panelId} className="ml-4 border-l pl-1">
          <UnitSiblings
            units={children}
            depth={depth + 1}
            handlers={handlers}
          />
        </div>
      ) : null}
    </li>
  )
}

function UnitSiblings({
  units,
  depth,
  handlers,
}: {
  units: OrganizationalUnit[]
  depth: number
  handlers: Handlers
}) {
  const queryClient = useQueryClient()
  const { ordered, controller } = useReorder(units, async (ids) => {
    await reorderOrganizationalUnits(ids)
    await queryClient.invalidateQueries({
      queryKey: ['structure', 'organizational-units'],
    })
    await queryClient.invalidateQueries({ queryKey: ['tickets'] })
  })
  return (
    <ul className="flex flex-col gap-1 py-1">
      {ordered.map((unit) => (
        <UnitNode
          key={unit.id}
          unit={unit}
          depth={depth}
          reorder={controller}
          handlers={handlers}
        />
      ))}
    </ul>
  )
}

export function OrgUnitTree({
  units,
  canManage,
  onAddChild,
  onEdit,
  onDelete,
}: Omit<Handlers, 'childrenOf'> & { units: OrganizationalUnit[] }) {
  const groups = useMemo(() => {
    const map = new Map<string | null, OrganizationalUnit[]>()
    for (const unit of flattenTree(units)) {
      const key = unit.parentId
      const list = map.get(key) ?? []
      list.push(unit)
      map.set(key, list)
    }
    return map
  }, [units])
  const handlers: Handlers = {
    canManage,
    childrenOf: (parentId) => groups.get(parentId) ?? [],
    onAddChild,
    onEdit,
    onDelete,
  }
  return (
    <div aria-label="Unidades organizacionales">
      <UnitSiblings
        units={groups.get(null) ?? []}
        depth={0}
        handlers={handlers}
      />
    </div>
  )
}
