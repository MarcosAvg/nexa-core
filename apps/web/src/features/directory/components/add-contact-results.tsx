import { Button } from '@/components/ui/button'
import type { Personnel } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'

import { contactFullName } from '../domain/contact'

export function AddContactResults({
  people,
  existingPersonIds,
  units,
  nodes,
  selectedPersonId,
  onSelect,
}: {
  people: Personnel[]
  existingPersonIds: ReadonlySet<string>
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  selectedPersonId: string
  onSelect: (person: Personnel) => void
}) {
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]))
  const buildingNames = new Map(
    nodes
      .filter((node) => node.semanticKind === 'building')
      .map((node) => [node.id, node.name]),
  )
  return (
    <div className="flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-1">
      {people.map((item) => {
        const existing = existingPersonIds.has(item.id)
        const meta = [
          item.employeeNumber,
          unitNames.get(item.organizationalUnitId),
          buildingNames.get(item.buildingId),
        ]
          .filter(Boolean)
          .join(' · ')
        return (
          <Button
            key={item.id}
            type="button"
            variant="outline"
            aria-pressed={selectedPersonId === item.id}
            disabled={existing}
            className="h-auto min-h-12 w-full flex-col items-start justify-center gap-0.5 rounded-lg px-3 py-2 text-left whitespace-normal aria-pressed:border-primary aria-pressed:bg-primary/5"
            onClick={() => onSelect(item)}
          >
            <span className="text-sm font-semibold">
              {contactFullName(item)}
            </span>
            <span className="text-xs font-normal text-muted-foreground">
              {meta}
            </span>
            {existing ? (
              <span className="text-xs font-medium text-muted-foreground">
                Ya está en el directorio
              </span>
            ) : null}
          </Button>
        )
      })}
    </div>
  )
}
