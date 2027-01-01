import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

import { sql } from 'drizzle-orm'

import type { Executor } from '../db/client.js'
import type { FileStore } from '../files/store.js'
import {
  deterministicUuid,
  mapScheduleDays,
  parseTemplateContent,
  RESPONSIVA_BG,
} from './transforms.js'
import { importMediaTypes } from './catalogs-media.js'
import { loadRows, putIdMap } from './store.js'

const BG_ASSET = fileURLToPath(
  new URL('../../assets/responsiva-bg.png', import.meta.url),
)

function asDate(value: unknown, fallback = new Date()): Date {
  if (value instanceof Date) return value
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return fallback
}

function asText(value: unknown): string {
  return String(value ?? '').trim()
}

async function mapId(input: {
  tx: Executor
  sourceTable: string
  sourceId: unknown
  targetTable: string
  targetId: string
}): Promise<void> {
  await putIdMap(input.tx, {
    sourceTable: input.sourceTable,
    sourceId: String(input.sourceId),
    targetTable: input.targetTable,
    targetId: input.targetId,
  })
}

async function importBuildings(tx: Executor) {
  const rows = await loadRows(tx, 'buildings')
  for (const row of rows) {
    const id = deterministicUuid('buildings', String(row.id))
    await tx.execute(sql`
      insert into public.buildings (id, name, sort_order, is_active, created_at, updated_at)
      values (${id}, ${asText(row.name)}, ${row.sort_order ?? null}, true,
        ${asDate(row.created_at).toISOString()}, ${asDate(row.updated_at).toISOString()})
      on conflict (id) do update set
        name = excluded.name, sort_order = excluded.sort_order,
        is_active = true, updated_at = excluded.updated_at
    `)
    await mapId({
      tx,
      sourceTable: 'buildings',
      sourceId: row.id,
      targetTable: 'buildings',
      targetId: id,
    })
  }
}

async function importFloors(tx: Executor, buildings: Map<string, string>) {
  const rows = await loadRows(tx, 'floors')
  for (const row of rows) {
    const id = deterministicUuid('floors', String(row.id))
    const buildingId = buildings.get(String(row.building_id))
    if (!buildingId) continue
    await tx.execute(sql`
      insert into public.floors (id, building_id, name, sort_order, is_active, created_at, updated_at)
      values (${id}, ${buildingId}, ${asText(row.label)}, ${row.sort_order ?? null}, true,
        ${asDate(row.updated_at).toISOString()}, ${asDate(row.updated_at).toISOString()})
      on conflict (id) do update set
        building_id = excluded.building_id, name = excluded.name,
        sort_order = excluded.sort_order, is_active = true,
        updated_at = excluded.updated_at
    `)
    await mapId({
      tx,
      sourceTable: 'floors',
      sourceId: row.id,
      targetTable: 'floors',
      targetId: id,
    })
  }
}

async function importSpecials(tx: Executor, buildings: Map<string, string>) {
  const rows = await loadRows(tx, 'special_accesses')
  for (const row of rows) {
    const id = deterministicUuid('special_accesses', String(row.id))
    const buildingId = buildings.get(String(row.building_id))
    if (!buildingId) continue
    await tx.execute(sql`
      insert into public.special_accesses (id, building_id, name, sort_order, is_active, created_at, updated_at)
      values (${id}, ${buildingId}, ${asText(row.name)}, ${row.sort_order ?? null}, true,
        ${asDate(row.updated_at).toISOString()}, ${asDate(row.updated_at).toISOString()})
      on conflict (id) do update set
        building_id = excluded.building_id, name = excluded.name,
        sort_order = excluded.sort_order, is_active = true,
        updated_at = excluded.updated_at
    `)
    await mapId({
      tx,
      sourceTable: 'special_accesses',
      sourceId: row.id,
      targetTable: 'special_accesses',
      targetId: id,
    })
  }
}

async function importUnits(tx: Executor) {
  const rows = await loadRows(tx, 'dependencies')
  for (const row of rows) {
    const id = deterministicUuid('dependencies', String(row.id))
    await tx.execute(sql`
      insert into public.organizational_units (
        id, parent_id, name, sort_order, is_active, created_at, updated_at
      ) values (${id}, null, ${asText(row.name)}, ${row.sort_order ?? null}, true,
        ${asDate(row.updated_at).toISOString()}, ${asDate(row.updated_at).toISOString()})
      on conflict (id) do update set
        name = excluded.name, sort_order = excluded.sort_order,
        parent_id = null, is_active = true, updated_at = excluded.updated_at
    `)
    await mapId({
      tx,
      sourceTable: 'dependencies',
      sourceId: row.id,
      targetTable: 'organizational_units',
      targetId: id,
    })
  }
}

async function importSchedules(tx: Executor) {
  const rows = await loadRows(tx, 'schedules')
  for (const row of rows) {
    const id = deterministicUuid('schedules', String(row.id))
    const days = mapScheduleDays(row.days)
    await tx.execute(sql`
      insert into public.schedules (id, name, days, sort_order, created_at, updated_at)
      values (${id}, ${asText(row.name)},
        array(select jsonb_array_elements_text(${JSON.stringify(days)}::jsonb)::smallint),
        ${row.sort_order ?? null},
        ${asDate(row.updated_at).toISOString()}, ${asDate(row.updated_at).toISOString()})
      on conflict (id) do update set
        name = excluded.name, days = excluded.days,
        sort_order = excluded.sort_order, updated_at = excluded.updated_at
    `)
    await mapId({
      tx,
      sourceTable: 'schedules',
      sourceId: row.id,
      targetTable: 'schedules',
      targetId: id,
    })
  }
}

async function importTemplates(tx: Executor, files: FileStore) {
  const rows = await loadRows(tx, 'document_templates')
  const mediaIds = new Set(
    (await loadRows(tx, 'access_media_types')).map((row) => String(row.id)),
  )
  let index = 0
  for (const row of rows) {
    index += 1
    const id = String(row.id)
    const mediaTypeId =
      row.media_type_id != null && mediaIds.has(String(row.media_type_id))
        ? String(row.media_type_id)
        : null
    await tx.execute(sql`
      insert into public.document_templates (
        id, name, content, version, sort_order, media_type_id, is_active,
        created_at, updated_at
      ) values (
        ${id}, ${asText(row.name)}, ${parseTemplateContent(row.content)},
        ${Number(row.version ?? 1)}, ${index}, ${mediaTypeId},
        ${row.active !== false},
        ${asDate(row.created_at).toISOString()}, ${asDate(row.updated_at).toISOString()}
      )
      on conflict (id) do update set
        name = excluded.name, content = excluded.content,
        version = excluded.version, media_type_id = excluded.media_type_id,
        is_active = excluded.is_active, updated_at = excluded.updated_at
    `)
    await mapId({
      tx,
      sourceTable: 'document_templates',
      sourceId: row.id,
      targetTable: 'document_templates',
      targetId: id,
    })
  }
  const existing = await tx.execute(sql`
    select id, background_file_path from public.document_templates order by sort_order nulls last, id
  `)
  const templateRows = existing.rows as Array<{
    id: string
    background_file_path: string | null
  }>
  if (
    templateRows.length > 0 &&
    templateRows.some((row) => !row.background_file_path)
  ) {
    const buffer = await readFile(BG_ASSET)
    const stored = await files.put('template-backgrounds', buffer, 'png')
    for (const template of templateRows) {
      if (template.background_file_path) continue
      await tx.execute(sql`
        update public.document_templates
        set background_file_path = ${stored.path}
        where id = ${template.id}
      `)
    }
  }
}

async function importSettings(tx: Executor) {
  const settings = await loadRows(tx, 'app_settings')
  const byKey = new Map(settings.map((row) => [String(row.key), row.value]))
  const orgName = String(byKey.get('orgName') ?? '')
  const replacementCost = String(byKey.get('replacementCost') ?? '')
  await tx.execute(sql`
    update public.instance_settings
    set organization_name = ${orgName},
        city = ${RESPONSIVA_BG.city},
        replacement_cost = ${replacementCost},
        timezone = ${RESPONSIVA_BG.timezone}
    where id = true
  `)
}

export async function importCatalogs(
  tx: Executor,
  files: FileStore,
): Promise<{ processed: number; details: Record<string, unknown> }> {
  await importBuildings(tx)
  const buildings = new Map(
    (await loadRows(tx, 'buildings')).map((row) => [
      String(row.id),
      deterministicUuid('buildings', String(row.id)),
    ]),
  )
  await importFloors(tx, buildings)
  await importSpecials(tx, buildings)
  await importUnits(tx)
  await importSchedules(tx)
  await importMediaTypes(tx)
  await importTemplates(tx, files)
  await importSettings(tx)
  return {
    processed: 8,
    details: { buildings: buildings.size },
  }
}
