import { Link } from '@tanstack/react-router'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import {
  accessSituationLabels,
  administrativeStatusLabels,
} from '../domain/labels'
import type { Personnel } from '../schemas'

function PersonnelRow({
  person,
  unitNames,
  nodeNames,
}: {
  person: Personnel
  unitNames: Map<string, string>
  nodeNames: Map<string, string>
}) {
  return (
    <tr className="border-t">
      <td className="px-3 py-2">
        <p className="font-medium">
          {person.firstName} {person.lastName}
        </p>
        <p className="text-xs text-muted-foreground">
          {person.employeeNumber ?? 'Sin número'} · {person.position}
        </p>
      </td>
      <td className="px-3 py-2">
        <p>{unitNames.get(person.organizationalUnitId) ?? '—'}</p>
        <p className="text-xs text-muted-foreground">{person.areaTeam}</p>
      </td>
      <td className="px-3 py-2">
        <p>{nodeNames.get(person.buildingNodeId) ?? '—'}</p>
        <p className="text-xs text-muted-foreground">
          {nodeNames.get(person.baseFloorNodeId) ?? '—'}
        </p>
      </td>
      <td className="px-3 py-2">
        <div className="flex flex-wrap gap-1">
          <Badge
            variant={
              person.administrativeStatus === 'active' ? 'default' : 'outline'
            }
          >
            {administrativeStatusLabels[person.administrativeStatus] ??
              person.administrativeStatus}
          </Badge>
          <Badge variant="secondary">
            {accessSituationLabels[person.accessSituation] ??
              person.accessSituation}
          </Badge>
          {person.inProcess ? (
            <Badge variant="outline">En proceso</Badge>
          ) : null}
        </div>
      </td>
      <td className="px-3 py-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/personal/$id" params={{ id: person.id }}>
            Ver
          </Link>
        </Button>
      </td>
    </tr>
  )
}

export function PersonnelTable({
  people,
  units,
  nodes,
}: {
  people: Personnel[]
  units: OrganizationalUnit[]
  nodes: LocationNode[]
}) {
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]))
  const nodeNames = new Map(nodes.map((node) => [node.id, node.name]))
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Persona</th>
            <th className="px-3 py-2 font-medium">Adscripción</th>
            <th className="px-3 py-2 font-medium">Ubicación</th>
            <th className="px-3 py-2 font-medium">Estado y acceso</th>
            <th className="px-3 py-2 font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <PersonnelRow
              key={person.id}
              person={person}
              unitNames={unitNames}
              nodeNames={nodeNames}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
