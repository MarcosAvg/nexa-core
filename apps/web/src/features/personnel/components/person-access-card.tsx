import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { useAuth } from '@/features/auth'
import type { Personnel } from '../schemas'
import { PersonAccessDialog } from './person-access-dialog'

function FloorGroups({ person }: { person: Personnel }) {
  if (person.floorAccess.length === 0) {
    return <p className="text-muted-foreground">Sin pisos asignados.</p>
  }
  const groups = new Map<string, Set<string>>()
  for (const item of person.floorAccess) {
    const key = `${item.buildingName} · ${item.mediaTypeName}`
    const floors = groups.get(key) ?? new Set<string>()
    floors.add(item.floorName)
    groups.set(key, floors)
  }
  return (
    <div className="flex flex-col gap-2">
      {[...groups.entries()].map(([label, floors]) => (
        <div key={label} className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {label}
          </span>
          {[...floors].map((floorName) => (
            <span
              key={floorName}
              className="rounded-full border px-2 py-0.5 text-xs"
            >
              {floorName}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

function SpecialGroups({ person }: { person: Personnel }) {
  if (person.specialAccesses.length === 0) {
    return <p className="text-muted-foreground">Sin accesos especiales.</p>
  }
  const groups = new Map<string, string[]>()
  for (const item of person.specialAccesses) {
    groups.set(item.buildingName, [
      ...(groups.get(item.buildingName) ?? []),
      item.name,
    ])
  }
  return (
    <div className="flex flex-col gap-2">
      {[...groups.entries()].map(([building, names]) => (
        <div key={building} className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {building}
          </span>
          {names.map((name) => (
            <span
              key={name}
              className="rounded-full border px-2 py-0.5 text-xs"
            >
              {name}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

export function PersonAccessCard({ person }: { person: Personnel }) {
  const canManage = useAuth().can('personnel.manage')
  const [editing, setEditing] = useState(false)
  return (
    <>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Accesos autorizados</CardTitle>
            <CardDescription>
              El perfil define las ubicaciones; los medios habilitan cada tipo.
            </CardDescription>
          </div>
          {canManage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => setEditing(true)}
            >
              Editar accesos
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">
              Pisos asignados
            </p>
            <FloorGroups person={person} />
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-muted-foreground">
              Accesos especiales
            </p>
            <SpecialGroups person={person} />
          </div>
        </CardContent>
      </Card>
      {editing ? (
        <PersonAccessDialog person={person} onClose={() => setEditing(false)} />
      ) : null}
    </>
  )
}
