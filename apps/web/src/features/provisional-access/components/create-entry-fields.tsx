import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

import type {
  BuildingOption,
  ExternalDetails,
  LocationValue,
} from '../domain/entry-form'
import type { LookupPerson, ProvisionalOptions } from '../schemas'
import { CreatePersonSection } from './create-person-section'
import { EntryLocationFields } from './entry-location-fields'

type FieldsProps = {
  options: ProvisionalOptions
  buildings: BuildingOption[]
  location: LocationValue
  onLocationChange: (value: LocationValue) => void
  person: LookupPerson | null
  onPersonSelect: (person: LookupPerson) => void
  onUnlinkPerson: () => void
  external: ExternalDetails
  onExternalChange: (value: ExternalDetails) => void
  reasonId: string
  onReasonChange: (value: string) => void
  comments: string
  onCommentsChange: (value: string) => void
}

export function CreateEntryFields(props: FieldsProps) {
  return (
    <>
      {props.buildings.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
          No hay edificios con medios de referencia configurados en tu alcance.
        </p>
      ) : null}
      <CreatePersonSection
        person={props.person}
        external={props.external}
        units={props.options.organizationalUnits}
        onExternalChange={props.onExternalChange}
        onSelectPerson={props.onPersonSelect}
        onUnlink={props.onUnlinkPerson}
      />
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
