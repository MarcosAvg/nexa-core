import type { Client, QueryResult } from 'pg'

function idFromRow(result: QueryResult<{ id: string }>): string {
  const row = result.rows[0]
  if (!row) throw new Error('Expected an inserted row')
  return row.id
}

export async function insertUser(
  client: Client,
  email: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into public.users (email, full_name, password_hash)
     values ($1, 'Test User', 'hash')
     returning id`,
    [email],
  )
  return idFromRow(result)
}

export async function insertRole(
  client: Client,
  name: string,
  capabilityCodes: string[],
): Promise<string> {
  const result = await client.query<{ id: string }>(
    'insert into public.roles (name) values ($1) returning id',
    [name],
  )
  const roleId = idFromRow(result)
  if (capabilityCodes.length > 0) {
    await client.query(
      `insert into public.role_capabilities (role_id, capability_code)
       select $1, unnest($2::text[])`,
      [roleId, capabilityCodes],
    )
  }
  return roleId
}

export async function insertBuilding(
  client: Client,
  name: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    'insert into public.buildings (name) values ($1) returning id',
    [name],
  )
  return idFromRow(result)
}

export async function insertFloor(
  client: Client,
  buildingId: string,
  name: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into public.floors (building_id, name) values ($1, $2) returning id`,
    [buildingId, name],
  )
  return idFromRow(result)
}

export async function insertSpecialAccess(
  client: Client,
  buildingId: string,
  name: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into public.special_accesses (building_id, name) values ($1, $2) returning id`,
    [buildingId, name],
  )
  return idFromRow(result)
}

export async function insertOrgType(
  client: Client,
  name: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    'insert into public.organizational_unit_types (name) values ($1) returning id',
    [name],
  )
  return idFromRow(result)
}

export async function insertOrgUnit(
  client: Client,
  typeId: string,
  name: string,
  parentId: string | null = null,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into public.organizational_units (parent_id, unit_type_id, name)
     values ($1, $2, $3) returning id`,
    [parentId, typeId, name],
  )
  return idFromRow(result)
}

type PersonnelInput = {
  firstName: string
  lastName: string
  orgUnitId: string
  buildingId: string
  floorId: string
  userId?: string | null
  email?: string | null
}

async function insertSchedule(
  client: Client,
  name: string,
  days: number[] = [1, 2, 3, 4, 5],
): Promise<string> {
  const result = await client.query<{ id: string }>(
    'insert into public.schedules (name, days) values ($1, $2) returning id',
    [name, days],
  )
  return idFromRow(result)
}

export async function insertPersonnel(
  client: Client,
  input: PersonnelInput,
): Promise<string> {
  const scheduleId = await insertSchedule(
    client,
    `Horario ${input.firstName} ${input.lastName} ${Date.now()}-${Math.random()}`,
  )
  const result = await client.query<{ id: string }>(
    `insert into public.personnel (
       first_name, last_name, employee_number, email, organizational_unit_id,
       area_team, position, building_id, base_floor_id,
       schedule_start_time, schedule_end_time, schedule_id, user_id
     ) values ($1, $2, 'EMP-1', $3, $4, 'Security', 'Guard', $5, $6, '08:00', '17:00', $7, $8)
     returning id`,
    [
      input.firstName,
      input.lastName,
      input.email ?? null,
      input.orgUnitId,
      input.buildingId,
      input.floorId,
      scheduleId,
      input.userId ?? null,
    ],
  )
  return idFromRow(result)
}

export async function insertMediaType(
  client: Client,
  name: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    'insert into public.media_types (name) values ($1) returning id',
    [name],
  )
  return idFromRow(result)
}

export async function insertMedia(
  client: Client,
  typeId: string,
  identifier: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into public.access_media (media_type_id, identifier)
     values ($1, $2) returning id`,
    [typeId, identifier],
  )
  return idFromRow(result)
}

export async function insertAssignment(
  client: Client,
  mediaId: string,
  personId: string,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into public.media_assignments (media_id, person_id)
     values ($1, $2) returning id`,
    [mediaId, personId],
  )
  return idFromRow(result)
}

type TicketInput = {
  type?: string
  status?: string
  requesterId: string
  targetPersonId?: string | null
  targetMediaId?: string | null
  resolutionOutcome?: string | null
  pauseReason?: string | null
  rejectionReason?: string | null
}

function defaultTicketType(input: TicketInput): string {
  if (input.type) return input.type
  if (input.targetPersonId) return 'modification'
  if (input.targetMediaId) return 'failure_report'
  return 'creation'
}

export async function insertTicket(
  client: Client,
  input: TicketInput,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into public.tickets (
       type, status, requester_id, target_person_id, target_media_id,
       resolution_outcome, pause_reason, rejection_reason
     ) values ($1, $2, $3, $4, $5, $6, $7, $8)
     returning id`,
    [
      defaultTicketType(input),
      input.status ?? 'open',
      input.requesterId,
      input.targetPersonId ?? null,
      input.targetMediaId ?? null,
      input.resolutionOutcome ?? null,
      input.pauseReason ?? null,
      input.rejectionReason ?? null,
    ],
  )
  return idFromRow(result)
}
