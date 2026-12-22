import { apiFetch } from '@/lib/api-client'
import {
  locationNodesResponseSchema,
  organizationalUnitsResponseSchema,
  type LocationNode,
  type OrganizationalUnit,
} from '../schemas'

export async function fetchLocationNodes(): Promise<LocationNode[]> {
  const data = await apiFetch<unknown>('/api/location-nodes')
  return locationNodesResponseSchema.parse(data).items
}

export async function fetchOrganizationalUnits(): Promise<
  OrganizationalUnit[]
> {
  const data = await apiFetch<unknown>('/api/organizational-units')
  return organizationalUnitsResponseSchema.parse(data).items
}
