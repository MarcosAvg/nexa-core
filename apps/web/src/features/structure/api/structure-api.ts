import { apiFetch } from '@/lib/api-client'
import {
  buildingSchema,
  buildingsResponseSchema,
  floorSchema,
  locationNodesResponseSchema,
  organizationalUnitSchema,
  organizationalUnitsResponseSchema,
  orgTypesResponseSchema,
  orgTypeSchema,
  scheduleSchema,
  schedulesResponseSchema,
  type Building,
  type Floor,
  type LocationNode,
  type OrganizationalUnit,
  type OrgType,
  type Schedule,
  type SpecialAccess,
} from '../schemas'

async function fetchList<T>(
  path: string,
  schema: { parse: (value: unknown) => { items: T[] } },
): Promise<T[]> {
  const data = await apiFetch<unknown>(path)
  return schema.parse(data).items
}

export function fetchBuildings(): Promise<Building[]> {
  return fetchList('/api/buildings', buildingsResponseSchema)
}

export function fetchLocationNodes(): Promise<LocationNode[]> {
  return fetchList('/api/location-nodes', locationNodesResponseSchema)
}

export function fetchOrgTypes(): Promise<OrgType[]> {
  return fetchList('/api/organizational-unit-types', orgTypesResponseSchema)
}

export function fetchOrganizationalUnits(): Promise<OrganizationalUnit[]> {
  return fetchList(
    '/api/organizational-units',
    organizationalUnitsResponseSchema,
  )
}

export function fetchSchedules(): Promise<Schedule[]> {
  return fetchList('/api/schedules', schedulesResponseSchema)
}

async function mutateItem<T>(
  url: string,
  method: 'POST' | 'PATCH',
  payload: unknown,
  schema: { parse: (value: unknown) => T },
): Promise<T> {
  const data = await apiFetch<unknown>(url, {
    method,
    body: JSON.stringify(payload),
  })
  return schema.parse(data)
}

export function createBuilding(input: {
  name: string
  isActive: boolean
}): Promise<Building> {
  return mutateItem('/api/buildings', 'POST', input, buildingSchema)
}

export function updateBuilding(
  id: string,
  input: { name: string; isActive: boolean },
): Promise<Building> {
  return mutateItem(`/api/buildings/${id}`, 'PATCH', input, buildingSchema)
}

export async function deleteBuilding(id: string): Promise<void> {
  await apiFetch<void>(`/api/buildings/${id}`, { method: 'DELETE' })
}

type ChildInput = { buildingId: string; name: string; isActive: boolean }

export function createFloor(input: ChildInput): Promise<Floor> {
  return mutateItem('/api/floors', 'POST', input, floorSchema)
}

export function updateFloor(id: string, input: ChildInput): Promise<Floor> {
  return mutateItem(`/api/floors/${id}`, 'PATCH', input, floorSchema)
}

export async function deleteFloor(id: string): Promise<void> {
  await apiFetch<void>(`/api/floors/${id}`, { method: 'DELETE' })
}

export function createSpecialAccess(input: ChildInput): Promise<SpecialAccess> {
  return mutateItem('/api/special-accesses', 'POST', input, floorSchema)
}

export function updateSpecialAccess(
  id: string,
  input: ChildInput,
): Promise<SpecialAccess> {
  return mutateItem(`/api/special-accesses/${id}`, 'PATCH', input, floorSchema)
}

export async function deleteSpecialAccess(id: string): Promise<void> {
  await apiFetch<void>(`/api/special-accesses/${id}`, { method: 'DELETE' })
}

type OrgTypeInput = { name: string; description?: string }

export function createOrgType(input: OrgTypeInput): Promise<OrgType> {
  return mutateItem(
    '/api/organizational-unit-types',
    'POST',
    { ...input, description: input.description || null },
    orgTypeSchema,
  )
}

export function updateOrgType(
  id: string,
  input: { name: string; description?: string; isActive: boolean },
): Promise<OrgType> {
  return mutateItem(
    `/api/organizational-unit-types/${id}`,
    'PATCH',
    { ...input, description: input.description || null },
    orgTypeSchema,
  )
}

export async function deleteOrgType(id: string): Promise<void> {
  await apiFetch<void>(`/api/organizational-unit-types/${id}`, {
    method: 'DELETE',
  })
}

type ScheduleInput = { name: string; days: number[] }

export function createSchedule(input: ScheduleInput): Promise<Schedule> {
  return mutateItem('/api/schedules', 'POST', input, scheduleSchema)
}

export function updateSchedule(
  id: string,
  input: Partial<ScheduleInput>,
): Promise<Schedule> {
  return mutateItem(`/api/schedules/${id}`, 'PATCH', input, scheduleSchema)
}

export async function deleteSchedule(id: string): Promise<void> {
  await apiFetch<void>(`/api/schedules/${id}`, { method: 'DELETE' })
}

type OrgUnitInput = {
  unitTypeId: string
  name: string
  parentId: string | null
}

export function createOrgUnit(
  input: OrgUnitInput,
): Promise<OrganizationalUnit> {
  return mutateItem(
    '/api/organizational-units',
    'POST',
    input,
    organizationalUnitSchema,
  )
}

export function updateOrgUnit(
  id: string,
  input: OrgUnitInput & { isActive: boolean },
): Promise<OrganizationalUnit> {
  return mutateItem(
    `/api/organizational-units/${id}`,
    'PATCH',
    input,
    organizationalUnitSchema,
  )
}

export async function deleteOrgUnit(id: string): Promise<void> {
  await apiFetch<void>(`/api/organizational-units/${id}`, { method: 'DELETE' })
}
