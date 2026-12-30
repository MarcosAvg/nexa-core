import { ChevronRight, Trash2 } from 'lucide-react'
import { useState } from 'react'

import {
  ReorderButtons,
  ReorderHandle,
  type DragController,
} from '@/components/shared/reorder'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { Building } from '../schemas'
import { ChildGroup } from './building-child-group'
import type { ChildCallbacks } from './building-types'

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}

function BuildingToggle({
  building,
  expanded,
  panelId,
  onToggle,
}: {
  building: Building
  expanded: boolean
  panelId: string
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={panelId}
      onClick={onToggle}
      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <ChevronRight
        aria-hidden="true"
        className={cn(
          'size-4 shrink-0 text-muted-foreground transition-transform',
          expanded && 'rotate-90',
        )}
      />
      <span className="truncate font-semibold">{building.name}</span>
      <StatusBadge
        tone={building.isActive ? 'success' : 'neutral'}
        className="shrink-0"
      >
        {building.isActive ? 'Activo' : 'Inactivo'}
      </StatusBadge>
      <span className="shrink-0 text-xs text-muted-foreground max-sm:hidden">
        {countLabel(building.floors.length, 'piso', 'pisos')} ·{' '}
        {countLabel(building.specialAccesses.length, 'acceso', 'accesos')}
      </span>
    </button>
  )
}

function BuildingActions({
  building,
  reorder,
  callbacks,
}: {
  building: Building
  reorder: DragController
  callbacks: {
    onEditBuilding: (building: Building) => void
    onDeleteBuilding: (building: Building) => void
  }
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <ReorderButtons
        id={building.id}
        label={building.name}
        controller={reorder}
      />
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="min-h-11"
        onClick={() => callbacks.onEditBuilding(building)}
      >
        Editar
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        aria-label={`Eliminar ${building.name}`}
        onClick={() => callbacks.onDeleteBuilding(building)}
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </div>
  )
}

function BuildingBody({
  building,
  canManage,
  callbacks,
}: {
  building: Building
  canManage: boolean
  callbacks: ChildCallbacks
}) {
  return (
    <div className="grid gap-4 border-t p-3 md:grid-cols-2">
      <ChildGroup
        title="Pisos"
        items={building.floors}
        kind="floor"
        buildingId={building.id}
        canManage={canManage}
        callbacks={callbacks}
      />
      <ChildGroup
        title="Accesos especiales"
        items={building.specialAccesses}
        kind="special"
        buildingId={building.id}
        canManage={canManage}
        callbacks={callbacks}
      />
    </div>
  )
}

export function BuildingCard({
  building,
  canManage,
  callbacks,
  reorder,
}: {
  building: Building
  canManage: boolean
  callbacks: ChildCallbacks & {
    onEditBuilding: (building: Building) => void
    onDeleteBuilding: (building: Building) => void
  }
  reorder: DragController
}) {
  const [expanded, setExpanded] = useState(false)
  const panelId = `building-${building.id}-details`
  return (
    <Card
      className="gap-0 overflow-hidden py-0 data-[dragging=true]:opacity-50 data-[over=true]:ring-2 data-[over=true]:ring-ring"
      {...reorder.targetProps(building.id)}
    >
      <div className="flex items-center gap-1 p-2">
        {canManage ? (
          <ReorderHandle
            id={building.id}
            label={building.name}
            controller={reorder}
          />
        ) : null}
        <BuildingToggle
          building={building}
          expanded={expanded}
          panelId={panelId}
          onToggle={() => setExpanded((value) => !value)}
        />
        {canManage ? (
          <BuildingActions
            building={building}
            reorder={reorder}
            callbacks={callbacks}
          />
        ) : null}
      </div>
      {expanded ? (
        <div id={panelId}>
          <BuildingBody
            building={building}
            canManage={canManage}
            callbacks={callbacks}
          />
        </div>
      ) : null}
    </Card>
  )
}
