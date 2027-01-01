import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import { conflictResolutionFor } from './diagnose.js'
import { insertAccessProfiles } from './personnel-access.js'
import { loadMaps, resolveFloor, type Maps } from './personnel-support.js'
import {
  cleanPhone,
  mapPersonStatus,
  normalizePersonName,
  normalizeSentence,
} from './transforms.js'
import { loadRows, putIdMap, type ProgressReporter } from './store.js'

function isoDate(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }
  if (value instanceof Date) return value.toISOString()
  return new Date().toISOString()
}

function safeEmail(value: unknown): string | null {
  const email = String(value ?? '')
    .trim()
    .toLowerCase()
  if (!email) return null
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null
}

async function textFields(
  tx: Executor,
  row: Record<string, unknown>,
): Promise<{ areaTeam: string; position: string }> {
  const area = String(row.area ?? '').trim()
  const position = String(row.position ?? '').trim()
  if (area !== '' && position !== '') return { areaTeam: area, position }
  const resolution = await conflictResolutionFor(tx, String(row.id))
  if (!resolution) {
    throw new Error(`Conflicto de personal sin resolver: ${String(row.id)}`)
  }
  return {
    areaTeam: area || resolution.areaTeam,
    position: position || resolution.position,
  }
}

type PersonRefs = {
  buildingId: string
  unitId: string
  scheduleId: string
  floorId: string
  areaTeam: string
  position: string
}

async function resolvePersonRefs(
  tx: Executor,
  row: Record<string, unknown>,
  maps: Maps,
): Promise<PersonRefs> {
  const buildingId = maps.buildings.get(String(row.building_id))
  const unitId = maps.units.get(String(row.dependency_id))
  const scheduleId = maps.schedules.get(String(row.schedule_id))
  const floorId = resolveFloor(maps, row.building_id, row.floor)
  if (!buildingId || !unitId || !scheduleId || !floorId) {
    throw new Error(`Referencia inválida en personal ${String(row.id)}`)
  }
  const fields = await textFields(tx, row)
  return {
    buildingId,
    unitId,
    scheduleId,
    floorId,
    areaTeam: normalizeSentence(fields.areaTeam),
    position: normalizeSentence(fields.position),
  }
}

type PersonRowInput = {
  tx: Executor
  row: Record<string, unknown>
  refs: PersonRefs
  phone: string | null
}

async function insertPersonnelRow(input: PersonRowInput): Promise<void> {
  const { tx, row, refs, phone } = input
  const id = String(row.id)
  await tx.execute(sql`
    insert into public.personnel (
      id, first_name, last_name, employee_number, email, phone,
      organizational_unit_id, area_team, position, building_id, base_floor_id,
      schedule_start_time, schedule_end_time, schedule_id,
      administrative_status, created_at, updated_at
    ) values (
      ${id}, ${normalizePersonName(String(row.first_name ?? ''))},
      ${normalizePersonName(String(row.last_name ?? ''))},
      ${row.employee_no == null ? null : String(row.employee_no)},
      ${safeEmail(row.email)}, ${phone},
      ${refs.unitId}, ${refs.areaTeam}, ${refs.position},
      ${refs.buildingId}, ${refs.floorId},
      ${String(row.entry_time ?? '08:00:00')}::time,
      ${String(row.exit_time ?? '17:00:00')}::time, ${refs.scheduleId},
      ${mapPersonStatus(row.status)},
      ${isoDate(row.created_at)}::timestamptz, ${isoDate(row.updated_at)}::timestamptz
    )
    on conflict (id) do update set
      first_name = excluded.first_name, last_name = excluded.last_name,
      employee_number = excluded.employee_number, email = excluded.email,
      phone = excluded.phone, organizational_unit_id = excluded.organizational_unit_id,
      area_team = excluded.area_team, position = excluded.position,
      building_id = excluded.building_id, base_floor_id = excluded.base_floor_id,
      schedule_start_time = excluded.schedule_start_time,
      schedule_end_time = excluded.schedule_end_time,
      schedule_id = excluded.schedule_id,
      administrative_status = excluded.administrative_status,
      updated_at = excluded.updated_at
  `)
  await putIdMap(tx, {
    sourceTable: 'personnel',
    sourceId: id,
    targetTable: 'personnel',
    targetId: id,
  })
}

export async function importPersonnel(
  tx: Executor,
  onProgress?: ProgressReporter,
): Promise<{
  processed: number
  details: Record<string, unknown>
}> {
  const maps = await loadMaps(tx)
  const enlaces = await loadRows(tx, 'enlaces')
  const phones = new Map<string, string | null>(
    enlaces.map((row) => [String(row.person_id), cleanPhone(row.extension)]),
  )
  const personnel = await loadRows(tx, 'personnel')
  for (const [index, row] of personnel.entries()) {
    const refs = await resolvePersonRefs(tx, row, maps)
    await insertPersonnelRow({
      tx,
      row,
      refs,
      phone: phones.get(String(row.id)) ?? null,
    })
    await onProgress?.(index + 1)
  }
  const access = await insertAccessProfiles(tx, maps)
  return {
    processed: personnel.length,
    details: {
      personnel: personnel.length,
      phones: [...phones.values()].filter(Boolean).length,
      ...access,
    },
  }
}
