import { sql } from 'drizzle-orm'

import type { Database } from '../db/client.js'
import type { ExportColumn } from '../exports/layout.js'
import { MEDIA_ORDER_BY } from '../media/order.js'
import type { PersonnelDto } from './service.js'

export type MediaTypeColumn = {
  id: string
  name: string
  isActive: boolean
  sortOrder: number | null
}

export type MediaIdentifiers = Map<string, Map<string, string[]>>

type MediaTypeRow = {
  id: string
  name: string
  is_active: boolean
  sort_order: number | null
}

export async function loadMediaTypeColumns(
  db: Database,
): Promise<MediaTypeColumn[]> {
  const rows = await db.execute(sql`
    select mt.id, mt.name, mt.is_active, mt.sort_order
    from public.media_types mt
    order by mt.sort_order nulls last, mt.name, mt.id
  `)
  return (rows.rows as MediaTypeRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    isActive: row.is_active,
    sortOrder: row.sort_order,
  }))
}

export async function loadMediaIdentifiers(
  db: Database,
  personIds: string[],
): Promise<MediaIdentifiers> {
  if (personIds.length === 0) return new Map()
  const rows = await db.execute(sql`
    select ma.person_id, m.media_type_id, m.identifier
    from public.media_assignments ma
    join public.access_media m on m.id = ma.media_id
    where ma.ended_at is null
      and ma.person_id in (
        select jsonb_array_elements_text(
          ${JSON.stringify(personIds)}::jsonb
        )::uuid
      )
    ${MEDIA_ORDER_BY}
  `)
  const result: MediaIdentifiers = new Map()
  for (const row of rows.rows as Array<{
    person_id: string
    media_type_id: string
    identifier: string | null
  }>) {
    const identifier = row.identifier?.trim()
    if (!identifier) continue
    const byType = result.get(row.person_id) ?? new Map<string, string[]>()
    const list = byType.get(row.media_type_id) ?? []
    if (!list.includes(identifier)) list.push(identifier)
    byType.set(row.media_type_id, list)
    result.set(row.person_id, byType)
  }
  return result
}

function visibleMediaTypes(
  types: MediaTypeColumn[],
  people: PersonnelDto[],
): MediaTypeColumn[] {
  const referenced = new Set<string>()
  for (const person of people) {
    for (const media of person.media) referenced.add(media.mediaTypeId)
    for (const floor of person.floorAccess) referenced.add(floor.mediaTypeId)
    for (const special of person.specialAccesses)
      referenced.add(special.mediaTypeId)
  }
  return types.filter((type) => type.isActive || referenced.has(type.id))
}

function folioText(
  identifiers: MediaIdentifiers,
  personId: string,
  mediaTypeId: string,
): string {
  const folios = identifiers.get(personId)?.get(mediaTypeId)
  return folios && folios.length > 0 ? folios.join(', ') : '—'
}

function floorsText(person: PersonnelDto, mediaTypeId: string): string {
  const names = person.floorAccess
    .filter((floor) => floor.mediaTypeId === mediaTypeId)
    .map((floor) => `${floor.buildingName} · ${floor.floorName}`)
  return [...new Set(names)].join(', ') || '—'
}

function specialsText(person: PersonnelDto, mediaTypeId: string): string {
  const names = person.specialAccesses
    .filter((special) => special.mediaTypeId === mediaTypeId)
    .map((special) => `${special.buildingName} · ${special.name}`)
  return [...new Set(names)].join(', ') || '—'
}

export function mediaTypeColumns(
  types: MediaTypeColumn[],
  identifiers: MediaIdentifiers,
  people: PersonnelDto[],
  selectedMediaTypeIds?: string[],
): ExportColumn<PersonnelDto>[] {
  const selected =
    selectedMediaTypeIds && selectedMediaTypeIds.length > 0
      ? new Set(selectedMediaTypeIds)
      : null
  const visible = visibleMediaTypes(types, people).filter(
    (type) => !selected || selected.has(type.id),
  )
  return visible.flatMap((type) => {
    const group = `Acceso ${type.name}`
    const columns: ExportColumn<PersonnelDto>[] = [
      {
        group,
        header: 'Folio(s)',
        value: (person) => folioText(identifiers, person.id, type.id),
        width: 20,
      },
    ]
    const hasFloors = people.some((person) =>
      person.floorAccess.some((floor) => floor.mediaTypeId === type.id),
    )
    if (hasFloors) {
      columns.push({
        group,
        header: 'Pisos autorizados',
        value: (person) => floorsText(person, type.id),
        width: 28,
      })
    }
    const hasSpecials = people.some((person) =>
      person.specialAccesses.some((special) => special.mediaTypeId === type.id),
    )
    if (hasSpecials) {
      columns.push({
        group,
        header: 'Accesos especiales autorizados',
        value: (person) => specialsText(person, type.id),
        width: 32,
      })
    }
    return columns
  })
}
