import { Link } from '@tanstack/react-router'
import { TriangleAlert } from 'lucide-react'

import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import { personnelSearchSchema, type DuplicateCandidate } from '../schemas'

const emptySearch = personnelSearchSchema.parse({})

function contextLabel(
  person: DuplicateCandidate,
  units: OrganizationalUnit[],
  nodes: LocationNode[],
) {
  const unit = units.find(
    (item) => item.id === person.organizationalUnitId,
  )?.name
  const building = nodes.find((item) => item.id === person.buildingId)?.name
  return [
    person.employeeNumber,
    unit,
    building,
    person.inScope ? null : 'Fuera de tu alcance',
  ]
    .filter(Boolean)
    .join(' · ')
}

export function DuplicateWarning({
  duplicates,
  units,
  nodes,
}: {
  duplicates: DuplicateCandidate[]
  units: OrganizationalUnit[]
  nodes: LocationNode[]
}) {
  if (duplicates.length === 0) return null
  const visible = duplicates.slice(0, 3)
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/15 p-2.5 text-xs text-warning-foreground"
    >
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold">Posibles registros duplicados</p>
        <ul className="flex flex-col gap-1">
          {visible.map((person) => {
            const context = contextLabel(person, units, nodes)
            return (
              <li
                key={person.id}
                className="flex flex-wrap items-center gap-x-1.5"
              >
                {person.inScope ? (
                  <Link
                    to="/personal"
                    search={{ ...emptySearch, detailId: person.id }}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium underline underline-offset-2"
                  >
                    {person.firstName} {person.lastName}
                  </Link>
                ) : (
                  <span className="font-medium">
                    {person.firstName} {person.lastName}
                  </span>
                )}
                {context ? <span className="opacity-80">{context}</span> : null}
              </li>
            )
          })}
        </ul>
        {duplicates.length > visible.length ? (
          <p className="opacity-80">
            y {duplicates.length - visible.length} más.
          </p>
        ) : null}
      </div>
    </div>
  )
}
