import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'

import { Input } from '@/components/ui/input'
import { provisionalAccessKeys } from '@/lib/query-keys'

import { lookupProvisionalPersons } from '../api/provisional-access-api'
import type { LookupPerson } from '../schemas'

function SelectedPerson({
  person,
  onClear,
}: {
  person: LookupPerson
  onClear: () => void
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
      <div>
        <p className="font-medium">{person.fullName}</p>
        <p className="text-xs text-muted-foreground">
          {person.employeeNumber ?? 'Sin # empleado'} ·{' '}
          {person.organizationalUnitName}
        </p>
      </div>
      <button
        type="button"
        className="text-xs text-primary underline"
        onClick={onClear}
      >
        Cambiar
      </button>
    </div>
  )
}

function PersonResults({
  people,
  onSelect,
}: {
  people: LookupPerson[]
  onSelect: (person: LookupPerson) => void
}) {
  return (
    <ul className="flex max-h-48 flex-col divide-y overflow-y-auto rounded-lg border">
      {people.map((person) => (
        <li key={person.id}>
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
      ))}
    </ul>
  )
}

export function PersonPicker({
  value,
  onSelect,
}: {
  value: LookupPerson | null
  onSelect: (person: LookupPerson | null) => void
}) {
  const [term, setTerm] = useState('')
  const trimmed = term.trim()
  const query = useQuery({
    queryKey: provisionalAccessKeys.persons(trimmed),
    queryFn: () => lookupProvisionalPersons(trimmed),
    enabled: trimmed.length >= 2 && !value,
  })
  if (value) {
    return (
      <SelectedPerson
        person={value}
        onClear={() => {
          onSelect(null)
          setTerm('')
        }}
      />
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted-foreground"
        />
        <Input
          aria-label="Buscar persona"
          placeholder="Escribe nombre o # empleado (mín. 2)"
          className="min-h-11 pl-9"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
        />
      </div>
      {query.isFetching ? (
        <p className="text-xs text-muted-foreground">Buscando…</p>
      ) : null}
      {query.data && query.data.length > 0 ? (
        <PersonResults people={query.data} onSelect={onSelect} />
      ) : null}
      {query.data && query.data.length === 0 && trimmed.length >= 2 ? (
        <p className="text-xs text-muted-foreground">
          Sin coincidencias en tu alcance.
        </p>
      ) : null}
    </div>
  )
}
