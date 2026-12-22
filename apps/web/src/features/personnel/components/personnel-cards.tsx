import { Link } from '@tanstack/react-router'

import { Button } from '@/components/ui/button'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import type { Personnel } from '../schemas'
import { PersonnelBadges, PersonnelMediaSummary } from './personnel-badges'

function PersonnelCard({
  person,
  unitNames,
  nodeNames,
}: {
  person: Personnel
  unitNames: Map<string, string>
  nodeNames: Map<string, string>
}) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <div className="flex flex-col gap-1">
        <p className="font-medium">
          {person.firstName} {person.lastName}
        </p>
        <p className="text-xs text-muted-foreground">
          {person.employeeNumber ?? 'Sin número'} · {person.position}
        </p>
      </div>
      <PersonnelBadges person={person} />
      <PersonnelMediaSummary person={person} />
      <div className="grid gap-1 text-sm">
        <p>{unitNames.get(person.organizationalUnitId) ?? '—'}</p>
        <p className="text-xs text-muted-foreground">{person.areaTeam}</p>
        <p className="text-xs text-muted-foreground">
          {nodeNames.get(person.buildingNodeId) ?? '—'} ·{' '}
          {nodeNames.get(person.baseFloorNodeId) ?? '—'}
        </p>
      </div>
      <Button asChild variant="outline" className="min-h-11 w-full">
        <Link to="/personal/$id" params={{ id: person.id }}>
          Ver
        </Link>
      </Button>
    </article>
  )
}

export function PersonnelCards({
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
    <div className="flex flex-col gap-3">
      {people.map((person) => (
        <PersonnelCard
          key={person.id}
          person={person}
          unitNames={unitNames}
          nodeNames={nodeNames}
        />
      ))}
    </div>
  )
}
