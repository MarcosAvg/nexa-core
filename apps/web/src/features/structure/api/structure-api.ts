import { apiFetch } from '@/lib/api-client'
import {
  buildingMediaTypeOptionSchema,
  buildingSchema,
  buildingsResponseSchema,
  floorSchema,
  locationNodesResponseSchema,
  organizationalUnitSchema,
  organizationalUnitsResponseSchema,
  scheduleSchema,
  schedulesResponseSchema,
  type Building,
  type BuildingMediaTypeOption,
  type Floor,
  type LocationNode,
  type OrganizationalUnit,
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

export async function fetchBuildingMediaTypeOptions(): Promise<
  BuildingMediaTypeOption[]
> {
  const data = await apiFetch<unknown>('/api/structure/media-type-options')
  return buildingMediaTypeOptionSchema
    .array()
    .parse((data as { items: unknown[] }).items)
}

export function createBuilding(input: {
  name: string
  isActive: boolean
  referenceMediaTypeIds?: string[]
}): Promise<Building> {
  return mutateItem('/api/buildings', 'POST', input, buildingSchema)
}

export function updateBuilding(
  id: string,
  input: { name: string; isActive: boolean; referenceMediaTypeIds?: string[] },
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

async function reorder(url: string, ids: string[]): Promise<void> {
  await apiFetch<void>(url, {
    method: 'PATCH',
    body: JSON.stringify({ ids }),
  })
}

export const reorderBuildings = (ids: string[]) =>
  reorder('/api/buildings/order', ids)
export const reorderFloors = (ids: string[]) =>
  reorder('/api/floors/order', ids)
export const reorderSpecialAccesses = (ids: string[]) =>
  reorder('/api/special-accesses/order', ids)
export const reorderOrganizationalUnits = (ids: string[]) =>
  reorder('/api/organizational-units/order', ids)
export const reorderSchedules = (ids: string[]) =>
  reorder('/api/schedules/order', ids)
