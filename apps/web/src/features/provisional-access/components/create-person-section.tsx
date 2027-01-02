import type { ExternalDetails } from '../domain/entry-form'
import { personSearchTerm } from '../domain/entry-form'
import { usePersonSuggestions } from '../hooks/use-person-suggestions'
import type { LookupPerson, ProvisionalOptions } from '../schemas'
import { ExternalPersonFields } from './external-person-fields'
import { PersonSuggestions } from './person-suggestions'

function LinkedNotice({
  person,
  onUnlink,
}: {
  person: LookupPerson
  onUnlink: () => void
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-success/40 bg-success/5 px-3 py-2 text-sm">
      <div>
        <p className="font-medium">
          Vinculado al inventario · {person.fullName}
        </p>
        <p className="text-xs text-muted-foreground">
          {person.employeeNumber ?? 'Sin # empleado'} ·{' '}
          {person.organizationalUnitName}
        </p>
      </div>
      <button
        type="button"
        className="min-h-11 shrink-0 text-xs font-medium text-primary underline"
        onClick={onUnlink}
      >
        Desvincular
      </button>
    </div>
  )
}

export function CreatePersonSection({
  person,
  external,
  units,
  onExternalChange,
  onSelectPerson,
  onUnlink,
}: {
  person: LookupPerson | null
  external: ExternalDetails
  units: ProvisionalOptions['organizationalUnits']
  onExternalChange: (value: ExternalDetails) => void
  onSelectPerson: (person: LookupPerson) => void
  onUnlink: () => void
}) {
  const term = personSearchTerm(external)
  const query = usePersonSuggestions(term, person === null)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">Datos de la persona</p>
      </div>
      {person ? <LinkedNotice person={person} onUnlink={onUnlink} /> : null}
      <ExternalPersonFields
        external={external}
        units={units}
        onChange={onExternalChange}
        disabled={person !== null}
      />
      <PersonSuggestions
        people={query.data}
        enabled={person === null && term.trim().length >= 2}
        isFetching={query.isFetching}
        onSelect={onSelectPerson}
      />
    </div>
  )
}
