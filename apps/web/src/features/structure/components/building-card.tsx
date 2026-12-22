import { Pencil, Plus, Trash2 } from 'lucide-react'

import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { Building, Floor, SpecialAccess } from '../schemas'

type ChildKind = 'floor' | 'special'

export type ChildTarget = {
  kind: ChildKind
  buildingId: string
  item: Floor | SpecialAccess | null
}

export type DeleteTarget =
  | { kind: 'building'; id: string; name: string }
  | { kind: 'floor' | 'special'; id: string; name: string }

type ChildCallbacks = {
  onAdd: (target: ChildTarget) => void
  onEdit: (target: ChildTarget) => void
  onDelete: (target: DeleteTarget) => void
}

function ChildRow({
  item,
  kind,
  buildingId,
  canManage,
  callbacks,
}: {
  item: Floor | SpecialAccess
  kind: ChildKind
  buildingId: string
  canManage: boolean
  callbacks: ChildCallbacks
}) {
  return (
    <li className="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm">
      <span className={item.isActive ? '' : 'text-muted-foreground'}>
        {item.name}
        {item.isActive ? '' : ' · Inactivo'}
      </span>
      {canManage ? (
        <span className="flex gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`Editar ${item.name}`}
            onClick={() => callbacks.onEdit({ kind, buildingId, item })}
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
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
        </span>
      ) : null}
    </li>
  )
}

function ChildGroup({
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
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{title}</p>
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
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">Sin registros.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map((item) => (
            <ChildRow
              key={item.id}
              item={item}
              kind={kind}
              buildingId={buildingId}
              canManage={canManage}
              callbacks={callbacks}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function BuildingHeader({
  building,
  canManage,
  onEdit,
  onDelete,
}: {
  building: Building
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <CardHeader className="flex flex-row items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <CardTitle>{building.name}</CardTitle>
        <StatusBadge
          tone={building.isActive ? 'success' : 'neutral'}
          className="self-start"
        >
          {building.isActive ? 'Activo' : 'Inactivo'}
        </StatusBadge>
      </div>
      {canManage ? (
        <div className="flex gap-1">
          <Button type="button" size="sm" variant="outline" onClick={onEdit}>
            Editar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={`Eliminar ${building.name}`}
            onClick={onDelete}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </CardHeader>
  )
}

export function BuildingCard({
  building,
  canManage,
  callbacks,
}: {
  building: Building
  canManage: boolean
  callbacks: ChildCallbacks & {
    onEditBuilding: (building: Building) => void
    onDeleteBuilding: (building: Building) => void
  }
}) {
  return (
    <Card>
      <BuildingHeader
        building={building}
        canManage={canManage}
        onEdit={() => callbacks.onEditBuilding(building)}
        onDelete={() => callbacks.onDeleteBuilding(building)}
      />
      <CardContent className="grid gap-4 md:grid-cols-2">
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
      </CardContent>
    </Card>
  )
}
