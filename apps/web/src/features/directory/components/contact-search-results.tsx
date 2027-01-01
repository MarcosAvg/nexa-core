import { ErrorAlert } from '@/components/shared/error-alert'
import type { Personnel } from '@/features/personnel'
import type { LocationNode, OrganizationalUnit } from '@/features/structure'

import { AddContactResults } from './add-contact-results'

export function ContactSearchResults({
  debounced,
  isLoading,
  error,
  people,
  existingPersonIds,
  units,
  nodes,
  selectedPersonId,
  onSelect,
}: {
  debounced: string
  isLoading: boolean
  error: unknown
  people: Personnel[]
  existingPersonIds: ReadonlySet<string>
  units: OrganizationalUnit[]
  nodes: LocationNode[]
  selectedPersonId: string
  onSelect: (person: Personnel) => void
}) {
  if (debounced.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Busca una persona por nombre, correo o teléfono.
      </p>
    )
  }
  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Buscando personas…</p>
  }
  if (error) return <ErrorAlert error={error} />
  if (people.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No hay personas que coincidan con la búsqueda.
      </p>
    )
  }
  return (
    <AddContactResults
      people={people}
      existingPersonIds={existingPersonIds}
      units={units}
      nodes={nodes}
      selectedPersonId={selectedPersonId}
      onSelect={onSelect}
    />
  )
}
