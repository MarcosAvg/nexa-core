import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

import type {
  BuildingOption,
  EntryMode,
  ExternalDetails,
  LocationValue,
} from '../domain/entry-form'
import type { LookupPerson, ProvisionalOptions } from '../schemas'
import { ExternalPersonFields } from './external-person-fields'
import { PersonPicker } from './person-picker'
import { EntryLocationFields } from './entry-location-fields'

type FieldsProps = {
  mode: EntryMode
  onModeChange: (mode: EntryMode) => void
  options: ProvisionalOptions
  buildings: BuildingOption[]
  location: LocationValue
  onLocationChange: (value: LocationValue) => void
  person: LookupPerson | null
  onPersonSelect: (person: LookupPerson | null) => void
  external: ExternalDetails
  onExternalChange: (value: ExternalDetails) => void
  reasonId: string
  onReasonChange: (value: string) => void
  comments: string
  onCommentsChange: (value: string) => void
}

function ModeToggle({
  mode,
  onChange,
}: {
  mode: EntryMode
  onChange: (mode: EntryMode) => void
}) {
  const options: Array<{ value: EntryMode; label: string }> = [
    { value: 'internal', label: 'Personal del inventario' },
    { value: 'external', label: 'Persona externa' },
  ]
  return (
    <div
      className="flex flex-wrap gap-2"
      role="group"
      aria-label="Tipo de persona"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={mode === option.value}
          className={
            mode === option.value
              ? 'min-h-11 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground'
              : 'min-h-11 rounded-md border px-3 text-sm font-medium'
          }
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function CreateEntryFields(props: FieldsProps) {
  return (
    <>
      {props.buildings.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          No hay edificios con medios de referencia configurados en tu alcance.
        </p>
      ) : null}
      <ModeToggle mode={props.mode} onChange={props.onModeChange} />
      {props.mode === 'internal' ? (
        <div className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Persona</span>
          <PersonPicker value={props.person} onSelect={props.onPersonSelect} />
        </div>
      ) : (
        <ExternalPersonFields
          external={props.external}
          units={props.options.organizationalUnits}
          onChange={props.onExternalChange}
        />
      )}
      <EntryLocationFields
        buildings={props.buildings}
        value={props.location}
        onChange={props.onLocationChange}
      />
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="entry-reason" className="font-medium">
          Motivo
        </label>
        <Select
          id="entry-reason"
          className="min-h-11"
          value={props.reasonId}
          onChange={(event) => props.onReasonChange(event.target.value)}
        >
          {props.options.reasons.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="entry-comments" className="font-medium">
          Comentarios (opcional)
        </label>
        <Textarea
          id="entry-comments"
          maxLength={1000}
          value={props.comments}
          onChange={(event) => props.onCommentsChange(event.target.value)}
        />
      </div>
    </>
  )
}
