import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

import {
  buildingFloors,
  editableBuildings,
  resolveBuildingId,
  resolveFloorId,
  unitOptions,
  type ExternalDetails,
  type LocationValue,
} from '../domain/entry-form'
import type { ProvisionalEntry, ProvisionalOptions } from '../schemas'
import { EntryLocationFields } from './entry-location-fields'
import { ExternalPersonFields } from './external-person-fields'

export type EditEntryFieldsProps = {
  entry: ProvisionalEntry
  options: ProvisionalOptions
  reasons: ProvisionalOptions['reasons']
  location: LocationValue
  onLocationChange: (value: LocationValue) => void
  external: ExternalDetails
  onExternalChange: (value: ExternalDetails) => void
  reasonId: string
  onReasonChange: (value: string) => void
  comments: string
  onCommentsChange: (value: string) => void
}

export function EditEntryFields(props: EditEntryFieldsProps) {
  const buildings = editableBuildings(props.options, props.entry.buildingId)
  const buildingId = resolveBuildingId(buildings, props.location.buildingId)
  const building = buildings.find((item) => item.id === buildingId)
  const floors = buildingFloors(
    building,
    props.location.floorId || props.entry.floorId,
  )
  const floorId = resolveFloorId(floors, props.location.floorId)
  const units = unitOptions(props.options, {
    id: props.entry.organizationalUnitId,
    name: props.entry.organizationalUnitName,
  })
  return (
    <>
      {props.entry.personId === null ? (
        <ExternalPersonFields
          external={props.external}
          units={units}
          onChange={props.onExternalChange}
        />
      ) : null}
      <EntryLocationFields
        buildings={buildings}
        value={{ buildingId, floorId }}
        onChange={props.onLocationChange}
        idPrefix="edit-entry"
      />
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="edit-reason" className="font-medium">
          Motivo
        </label>
        <Select
          id="edit-reason"
          className="min-h-11"
          value={props.reasonId}
          onChange={(event) => props.onReasonChange(event.target.value)}
        >
          {props.reasons.map((reason) => (
            <option key={reason.id} value={reason.id}>
              {reason.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <label htmlFor="edit-comments" className="font-medium">
          Comentarios
        </label>
        <Textarea
          id="edit-comments"
          maxLength={1000}
          value={props.comments}
          onChange={(event) => props.onCommentsChange(event.target.value)}
        />
      </div>
    </>
  )
}
