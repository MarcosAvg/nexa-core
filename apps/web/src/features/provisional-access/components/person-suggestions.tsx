import { Link } from 'lucide-react'

import type { LookupPerson } from '../schemas'

function SuggestionRow({
  person,
  onSelect,
}: {
  person: LookupPerson
  onSelect: (person: LookupPerson) => void
}) {
  return (
    <li>
      <button
        type="button"
        className="flex min-h-11 w-full flex-col px-3 py-2 text-left text-sm hover:bg-muted"
        onClick={() => onSelect(person)}
      >
        <span className="font-medium">{person.fullName}</span>
        <span className="text-xs text-muted-foreground">
          {person.employeeNumber ?? 'Sin # empleado'} ·{' '}
          {person.organizationalUnitName}
        </span>
      </button>
    </li>
  )
}

export function PersonSuggestions({
  people,
  enabled,
  isFetching,
  onSelect,
}: {
  people: LookupPerson[] | undefined
  enabled: boolean
  isFetching: boolean
  onSelect: (person: LookupPerson) => void
}) {
  if (!enabled) return null
  if (isFetching) {
    return (
      <p className="text-xs text-muted-foreground">Buscando coincidencias…</p>
    )
  }
  if (!people) return null
  if (people.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Sin coincidencias en tu alcance; se registrará como persona externa.
      </p>
    )
  }
  return (
    <div className="overflow-hidden rounded-lg border">
      <p className="flex items-center gap-1 border-b bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground">
        <Link aria-hidden="true" className="size-3" />
        Posibles coincidencias — selecciona para vincular
      </p>
      <ul className="flex max-h-40 flex-col divide-y overflow-y-auto">
        {people.map((person) => (
          <SuggestionRow key={person.id} person={person} onSelect={onSelect} />
        ))}
      </ul>
    </div>
  )
}
