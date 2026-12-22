import { DataTable, type DataTableColumn } from '@/components/shared/data-table'
import { Button } from '@/components/ui/button'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'
import type { Personnel } from '../schemas'
import { PersonnelBadges, PersonnelMediaSummary } from './personnel-badges'
import { PersonnelCards } from './personnel-cards'

function PersonCell({ person }: { person: Personnel }) {
  return (
    <div>
      <p className="font-medium">
        {person.firstName} {person.lastName}
      </p>
      <p className="text-xs text-muted-foreground">
        {person.employeeNumber ?? 'Sin número'} · {person.position}
      </p>
    </div>
  )
}

function UnitCell({
  person,
  unitNames,
}: {
  person: Personnel
  unitNames: Map<string, string>
}) {
  return (
    <div>
      <p>{unitNames.get(person.organizationalUnitId) ?? '—'}</p>
      <p className="text-xs text-muted-foreground">{person.areaTeam}</p>
    </div>
  )
}

function LocationCell({
  person,
  nodeNames,
}: {
  person: Personnel
  nodeNames: Map<string, string>
}) {
  return (
    <div>
      <p>{nodeNames.get(person.buildingId) ?? '—'}</p>
      <p className="text-xs text-muted-foreground">
        {nodeNames.get(person.baseFloorId) ?? '—'}
      </p>
    </div>
  )
}

function personnelColumns(
  unitNames: Map<string, string>,
  nodeNames: Map<string, string>,
  onOpen: (id: string) => void,
): Array<DataTableColumn<Personnel>> {
  return [
    {
      id: 'person',
      header: 'Persona',
      cell: (person) => <PersonCell person={person} />,
    },
    {
      id: 'unit',
      header: 'Adscripción',
      hideBelow: 'xl',
      cell: (person) => <UnitCell person={person} unitNames={unitNames} />,
    },
    {
      id: 'location',
      header: 'Ubicación',
      hideBelow: '2xl',
      cell: (person) => <LocationCell person={person} nodeNames={nodeNames} />,
    },
    {
      id: 'media',
      header: 'Medios',
      hideBelow: 'lg',
      cell: (person) => <PersonnelMediaSummary person={person} />,
    },
    {
      id: 'status',
      header: 'Estado y acceso',
      hint: 'Estado administrativo, situación de acceso e indicador de proceso.',
      cell: (person) => <PersonnelBadges person={person} />,
    },
    {
      id: 'actions',
      header: 'Acciones',
      align: 'right',
      cell: (person) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpen(person.id)}
        >
          Ver
        </Button>
      ),
    },
  ]
}

export function PersonnelTable({
  people,
  units,
  nodes,
  onOpen,
}: {
  people: Personnel[]
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  onOpen: (id: string) => void
}) {
  const unitNames = new Map(units.map((unit) => [unit.id, unit.name]))
  const nodeNames = new Map(nodes.map((node) => [node.id, node.name]))
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          rows={people}
          getRowId={(person) => person.id}
          columns={personnelColumns(unitNames, nodeNames, onOpen)}
          onRowClick={(person) => onOpen(person.id)}
        />
      </div>
      <div className="lg:hidden">
        <PersonnelCards
          people={people}
          units={units}
          nodes={nodes}
          onOpen={onOpen}
        />
      </div>
    </>
  )
}
