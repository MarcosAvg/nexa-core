import { Building2, Shield } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { InfoBlock } from '@/components/shared/panel-kit'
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
  const groups = new Map<string, Map<string, string[]>>()
  for (const item of person.floorAccess) {
    const key = `${item.buildingName} · ${item.mediaTypeName}`
    const current = groups.get(key) ?? new Map<string, string[]>()
    const keyFloor = item.floorName
    current.set(keyFloor, [...(current.get(keyFloor) ?? []), item.floorName])
    groups.set(key, current)
  }
  return (
    <div className="flex flex-col gap-2">
      {[...groups.entries()].map(([label, floors]) => (
        <div key={label} className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {label}
          </span>
          {[...floors.keys()].map((floorName) => (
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

function AccessContent({ person }: { person: Personnel }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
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
    </div>
  )
}

function EmbeddedAccess({
  person,
  editButton,
}: {
  person: Personnel
  editButton: ReactNode
}) {
  return (
    <>
      <InfoBlock
        title="Pisos asignados"
        icon={<Building2 aria-hidden="true" className="size-3.5" />}
        action={editButton}
      >
        <FloorGroups person={person} />
      </InfoBlock>
      <InfoBlock
        title="Accesos especiales"
        icon={<Shield aria-hidden="true" className="size-3.5" />}
      >
        <SpecialGroups person={person} />
      </InfoBlock>
    </>
  )
}

export function PersonAccessCard({
  person,
  embedded = false,
}: {
  person: Personnel
  embedded?: boolean
}) {
  const auth = useAuth()
  const canManage = auth.can('personnel.manage')
  const canRequest = auth.can('tickets.create')
  const [editing, setEditing] = useState(false)
  const editButton =
    canManage || canRequest ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 min-h-8 px-2.5"
        onClick={() => setEditing(true)}
      >
        Editar accesos
      </Button>
    ) : null
  return (
    <>
      {embedded ? (
        <EmbeddedAccess person={person} editButton={editButton} />
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Accesos autorizados</CardTitle>
              <CardDescription>
                El perfil define las ubicaciones; los medios habilitan cada
                tipo.
              </CardDescription>
            </div>
            {editButton}
          </CardHeader>
          <CardContent>
            <AccessContent person={person} />
          </CardContent>
        </Card>
      )}
      {editing ? (
        <PersonAccessDialog person={person} onClose={() => setEditing(false)} />
      ) : null}
    </>
  )
}
