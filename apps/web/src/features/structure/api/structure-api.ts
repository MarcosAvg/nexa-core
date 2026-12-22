import { apiFetch } from '@/lib/api-client'
import {
  locationNodesResponseSchema,
  locationNodeSchema,
  locationTypeSchema,
  locationTypesResponseSchema,
  organizationalUnitSchema,
  organizationalUnitsResponseSchema,
  orgTypesResponseSchema,
  orgTypeSchema,
  type LocationNode,
  type LocationType,
  type OrganizationalUnit,
  type OrgType,
  type SemanticKind,
} from '../schemas'

async function fetchList<T>(
  path: string,
  schema: { parse: (value: unknown) => { items: T[] } },
): Promise<T[]> {
  const data = await apiFetch<unknown>(path)
  return schema.parse(data).items
}

export function fetchLocationTypes(): Promise<LocationType[]> {
  return fetchList('/api/location-node-types', locationTypesResponseSchema)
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

type DescriptionInput = { description?: string }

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

type LocationTypeInput = DescriptionInput & {
  name: string
  semanticKind: SemanticKind
}

export function createLocationType(
  input: LocationTypeInput,
): Promise<LocationType> {
  return mutateItem(
    '/api/location-node-types',
    'POST',
    { ...input, description: input.description || null },
    locationTypeSchema,
  )
}

type CatalogUpdateInput = DescriptionInput & { name: string; isActive: boolean }

export function updateLocationType(
  id: string,
  input: CatalogUpdateInput,
): Promise<LocationType> {
  return mutateItem(
    `/api/location-node-types/${id}`,
    'PATCH',
    { ...input, description: input.description || null },
    locationTypeSchema,
  )
}

export async function deleteLocationType(id: string): Promise<void> {
  await apiFetch<void>(`/api/location-node-types/${id}`, { method: 'DELETE' })
}

type LocationNodeInput = {
  nodeTypeId: string
  name: string
  parentId: string | null
  hasAccessControl: boolean
}

export function createLocationNode(
  input: LocationNodeInput,
): Promise<LocationNode> {
  return mutateItem('/api/location-nodes', 'POST', input, locationNodeSchema)
}

export function updateLocationNode(
  id: string,
  input: LocationNodeInput & { isActive: boolean },
): Promise<LocationNode> {
  return mutateItem(
    `/api/location-nodes/${id}`,
    'PATCH',
    input,
    locationNodeSchema,
  )
}

export async function deleteLocationNode(id: string): Promise<void> {
  await apiFetch<void>(`/api/location-nodes/${id}`, { method: 'DELETE' })
}

type OrgTypeInput = DescriptionInput & { name: string }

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
  input: CatalogUpdateInput,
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
